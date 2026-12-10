import { db } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";
import { storeImage } from "@/lib/images";
import { deleteFile } from "@/lib/uploads";
import { formLang, sameOrigin, seeOther } from "@/lib/route-helpers";

/** Admin uploads or removes a partner logo. Shown publicly only while written consent is recorded. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/partners/[id]/logo">) {
  if (!sameOrigin(req)) return new Response("Forbidden", { status: 403 });
  const id = Number((await ctx.params).id);
  const form = await req.formData();
  const lang = formLang(form);
  const back = (q: string) => seeOther(req, `/${lang}/admin/partners?edit=${id}&${q}#logo`);
  const user = await getCurrentUser();
  if (!user || !hasRole(user, "admin")) return new Response("Forbidden", { status: 403 });
  const p = db().prepare("SELECT logo FROM partners WHERE id = ?").get(id) as { logo: string | null } | undefined;
  if (!p) return new Response("Not found", { status: 404 });

  if (form.get("op") === "delete") {
    await deleteFile(p.logo);
    db().prepare("UPDATE partners SET logo = NULL WHERE id = ?").run(id);
    audit(user.id, "partner.logo_delete", "partner", id);
    return back("logo=removed");
  }
  const file = form.get("image");
  if (!(file instanceof File) || file.size === 0) return back("error=image_missing");
  const r = await storeImage(Buffer.from(await file.arrayBuffer()), "logos", 512);
  if (typeof r === "string") return back(`error=${r}`);
  await deleteFile(p.logo);
  db().prepare("UPDATE partners SET logo = ? WHERE id = ?").run(r.key, id);
  audit(user.id, "partner.logo_upload", "partner", id);
  return back("logo=saved");
}
