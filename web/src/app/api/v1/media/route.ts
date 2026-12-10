import { db, nowIso } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";
import { storeImage } from "@/lib/images";
import { formLang, sameOrigin, seeOther } from "@/lib/route-helpers";

/** Upload an image to the media library (admins and editors). Re-encoded to WebP, max 1600px. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const form = await req.formData();
  const lang = formLang(form);
  const back = (q: string) => seeOther(req, `/${lang}/admin/media?${q}`);
  const user = await getCurrentUser();
  if (!user || !hasRole(user, "admin", "editor")) return new Response("Forbidden", { status: 403 });
  const altEn = String(form.get("alt_en") ?? "").trim().slice(0, 200);
  const altAr = String(form.get("alt_ar") ?? "").trim().slice(0, 200) || null;
  if (!altEn) return back("error=missing");
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return back("error=image_missing");
  const r = await storeImage(Buffer.from(await file.arrayBuffer()), "media", 1600);
  if (typeof r === "string") return back(`error=${r}`);
  const row = db()
    .prepare("INSERT INTO media (file, alt_en, alt_ar, width, height, bytes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(r.key, altEn, altAr, r.width, r.height, r.bytes, user.id, nowIso());
  audit(user.id, "media.upload", "media", Number(row.lastInsertRowid));
  return back("saved=1");
}
