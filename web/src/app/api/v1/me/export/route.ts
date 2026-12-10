import { db } from "@/lib/db";
import { audit, getCurrentUser } from "@/lib/auth";

/** Right of access: a member downloads everything Mixlat holds about them as JSON. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const q = (sql: string) => db().prepare(sql).all(user.id);
  const profile = db()
    .prepare("SELECT id, email, name, phone, city, headline, bio, locale, visibility, created_at FROM users WHERE id = ?")
    .get(user.id);
  const body = {
    exported_at: new Date().toISOString(),
    profile,
    roles: user.roles,
    consents: q("SELECT kind, granted_at FROM consents WHERE user_id = ?"),
    startups_owned: q("SELECT id, slug, name_en, name_ar, verification, created_at FROM startups WHERE owner_id = ?"),
    event_registrations: q(
      "SELECT e.title_en, r.ticket_code, r.checked_in_at, r.created_at FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE r.user_id = ?",
    ),
    intro_requests_sent: q("SELECT startup_id, message, status, created_at FROM intro_requests WHERE requester_id = ?"),
    opportunities_submitted: q("SELECT title_en, status, created_at FROM opportunities WHERE submitted_by = ?"),
    applications_sent: q("SELECT o.title_en, a.name, a.email, a.phone, a.link, a.message, a.status, a.created_at FROM opportunity_applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE a.user_id = ?"),
    team_memberships: q("SELECT s.name_en, m.title FROM startup_members m JOIN startups s ON s.id = m.startup_id WHERE m.user_id = ?"),
    partner_introductions: q("SELECT q.org_name, s.name_en AS startup, pi.status, pi.created_at FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id WHERE s.owner_id = ?"),
    founder_verification: db().prepare("SELECT founder_verification, founder_evidence FROM users WHERE id = ?").get(user.id),
    signed_in_devices: q("SELECT created_at, expires_at, user_agent FROM sessions WHERE user_id = ?"),
  };
  // Plan §4.11: personal-data exports are recorded in the audit log.
  audit(user.id, "data.export", "user", user.id);
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="mixlat-my-data.json"`,
      "cache-control": "no-store",
    },
  });
}
