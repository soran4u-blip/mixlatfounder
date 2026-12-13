import { db, nowIso } from "@/lib/db";
import { audit } from "@/lib/auth";
import { readFile } from "@/lib/uploads";

type Ctx = RouteContext<"/api/v1/deck/[token]">;

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const link = db().prepare(
    `SELECT dl.id, dl.startup_id, dl.recipient_email, dl.expires_at, dl.revoked_at, s.slug, s.deck_file
     FROM deck_links dl JOIN startups s ON s.id = dl.startup_id
     WHERE dl.token = ?`
  ).get(token) as {
    id: number; startup_id: number; recipient_email: string; expires_at: string; revoked_at: string | null;
    slug: string; deck_file: string | null;
  } | undefined;

  const now = nowIso();
  if (!link || link.revoked_at || link.expires_at <= now || !link.deck_file) {
    return new Response("Not found", { status: 404 });
  }
  const buf = await readFile(link.deck_file).catch(() => null);
  if (!buf) return new Response("Not found", { status: 404 });

  db().prepare("UPDATE deck_links SET view_count = view_count + 1, last_viewed_at = ? WHERE id = ?").run(now, link.id);
  audit(null, "deck.token_view", "deck_link", link.id, link.recipient_email);

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${link.slug}-pitch-deck.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
