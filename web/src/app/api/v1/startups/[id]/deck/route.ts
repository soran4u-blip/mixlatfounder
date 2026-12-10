import { db } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";
import { getStartupById } from "@/lib/data";
import { isLocale } from "@/lib/i18n";
import { checkPdf, deleteFile, readFile, saveFile } from "@/lib/uploads";

type Ctx = RouteContext<"/api/v1/startups/[id]/deck">;

/** Owner, team and admins always; investors (or all signed-in members, if the owner chose) otherwise. */
async function canView(startupId: number) {
  const user = await getCurrentUser();
  const s = getStartupById(startupId);
  if (!s || !s.deck_file || !user) return { s, user, ok: false };
  const team = !!db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ?").get(startupId, user.id);
  const ok = s.owner_id === user.id || team || hasRole(user, "admin") || hasRole(user, "investor") || s.deck_visibility === "members";
  return { s, user, ok };
}

export async function GET(_req: Request, ctx: Ctx) {
  const id = Number((await ctx.params).id);
  const { s, user, ok } = await canView(id);
  if (!ok || !s?.deck_file) return new Response("Not found", { status: 404 });
  const buf = await readFile(s.deck_file).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });
  audit(user?.id ?? null, "deck.download", "startup", id);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${s.slug}-pitch-deck.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}

/** Upload, replace or remove the deck. Same-origin form post from the startup edit page. */
export async function POST(req: Request, ctx: Ctx) {
  const id = Number((await ctx.params).id);
  const form = await req.formData();
  const langRaw = String(form.get("lang") ?? "en");
  const lang = isLocale(langRaw) ? langRaw : "en";
  const back = (q: string) => Response.redirect(new URL(`/${lang}/account/startups/${id}?${q}#deck`, req.url), 303);

  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return new Response("Forbidden", { status: 403 });
  const user = await getCurrentUser();
  const s = getStartupById(id);
  if (!user || !s || (s.owner_id !== user.id && !hasRole(user, "admin"))) return new Response("Forbidden", { status: 403 });

  if (form.get("op") === "delete") {
    await deleteFile(s.deck_file);
    db().prepare("UPDATE startups SET deck_file = NULL WHERE id = ?").run(id);
    audit(user.id, "deck.delete", "startup", id);
    return back("deck=removed");
  }

  const visibility = form.get("deck_visibility") === "members" ? "members" : "investors";
  const file = form.get("deck");
  if (file instanceof File && file.size > 0) {
    const buf = Buffer.from(await file.arrayBuffer());
    const check = checkPdf(buf);
    if (check !== "ok") return back(`error=deck_${check}`);
    const key = await saveFile("decks", buf, "pdf");
    await deleteFile(s.deck_file);
    db().prepare("UPDATE startups SET deck_file = ?, deck_visibility = ? WHERE id = ?").run(key, visibility, id);
    audit(user.id, "deck.upload", "startup", id);
  } else {
    db().prepare("UPDATE startups SET deck_visibility = ? WHERE id = ?").run(visibility, id);
  }
  return back("deck=saved");
}
