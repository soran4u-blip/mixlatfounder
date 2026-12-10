import { db } from "@/lib/db";
import { audit, getCurrentUser, hasRole } from "@/lib/auth";

const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // block spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/admin/events/[id]/attendees.csv">) {
  const user = await getCurrentUser();
  if (!hasRole(user, "admin", "organizer")) return new Response("Forbidden", { status: 403 });
  const { id } = await ctx.params;
  const ev = db().prepare("SELECT organizer_id FROM events WHERE id = ?").get(Number(id)) as { organizer_id: number | null } | undefined;
  if (!ev || (!hasRole(user, "admin") && ev.organizer_id !== user!.id)) return new Response("Not found", { status: 404 });
  const rows = db()
    .prepare("SELECT name, email, ticket_code, created_at, checked_in_at FROM event_registrations WHERE event_id = ? ORDER BY created_at")
    .all(Number(id)) as Record<string, unknown>[];
  audit(user!.id, "event.export_attendees", "event", Number(id));
  const header = ["name", "email", "ticket_code", "registered_at", "checked_in_at"];
  const lines = [header.join(","), ...rows.map((r) => Object.values(r).map(cell).join(","))];
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="event-${id}-attendees.csv"`,
      "cache-control": "no-store",
    },
  });
}
