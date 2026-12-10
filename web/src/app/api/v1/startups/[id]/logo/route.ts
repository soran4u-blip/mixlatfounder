import { db } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";
import { getStartupById } from "@/lib/data";
import { storeImage } from "@/lib/images";
import { deleteFile } from "@/lib/uploads";
import { formLang, sameOrigin, seeOther } from "@/lib/route-helpers";

/** Upload or remove a startup logo (owner or admin). Stored as re-encoded WebP, max 512px. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/startups/[id]/logo">) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const id = Number((await ctx.params).id);
  const form = await req.formData();
  const lang = formLang(form);
  const back = (q: string) => seeOther(req, `/${lang}/account/startups/${id}?${q}#logo`);
  const user = await getCurrentUser();
  const s = getStartupById(id);
  if (!user || !s || (s.owner_id !== user.id && !hasRole(user, "admin"))) return new Response("Forbidden", { status: 403 });

  if (form.get("op") === "delete") {
    await deleteFile(s.logo);
    db().prepare("UPDATE startups SET logo = NULL WHERE id = ?").run(id);
    audit(user.id, "logo.delete", "startup", id);
    return back("logo=removed");
  }
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return back("error=image_missing");
  const r = await storeImage(Buffer.from(await file.arrayBuffer()), "logos", 512);
  if (typeof r === "string") return back(`error=${r}`);
  await deleteFile(s.logo);
  db().prepare("UPDATE startups SET logo = ? WHERE id = ?").run(r.key, id);
  audit(user.id, "logo.upload", "startup", id);
  return back("logo=saved");
}
