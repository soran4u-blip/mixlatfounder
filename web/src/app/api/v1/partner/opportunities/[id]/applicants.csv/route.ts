import { db } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";

const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/partner/opportunities/[id]/applicants.csv">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Forbidden", { status: 403 });
  const oppId = Number((await ctx.params).id);
  const opp = db().prepare(
    `SELECT o.id, o.submitted_by, po.partner_id
     FROM opportunities o LEFT JOIN partner_opportunities po ON po.opportunity_id = o.id
     WHERE o.id = ?`
  ).get(oppId) as { id: number; submitted_by: number | null; partner_id: number | null } | undefined;

  if (!opp) return new Response("Not found", { status: 404 });
  const isPartnerMember = opp.partner_id
    ? !!db().prepare("SELECT 1 FROM partner_members WHERE partner_id = ? AND user_id = ?").get(opp.partner_id, user.id)
    : false;
  if (!hasRole(user, "admin") && opp.submitted_by !== user.id && !isPartnerMember) {
    return new Response("Forbidden", { status: 403 });
  }

  const rows = db().prepare(
    "SELECT name, email, phone, link, status, created_at, message FROM opportunity_applications WHERE opportunity_id = ? ORDER BY created_at DESC"
  ).all(oppId) as Record<string, unknown>[];

  audit(user.id, "partner.export_applicants", "opportunity", oppId);
  const header = ["name", "email", "phone", "link", "status", "created_at", "message"];
  const lines = [header.join(","), ...rows.map((r) => header.map((k) => cell(r[k])).join(","))];

  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="opportunity-${oppId}-applicants.csv"`,
      "cache-control": "no-store",
    },
  });
}
