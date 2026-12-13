import "server-only";
import { db, nowIso } from "./db";
import { normalizeArabic } from "./text";

export type Startup = {
  id: number; slug: string; name_en: string; name_ar: string | null; tagline_en: string; tagline_ar: string | null;
  about_en: string; about_ar: string | null; sector: string; city: string; stage: string; team_size: string;
  business_model: string; website: string | null; founded_year: number | null; brand_color: string;
  registration_no: string | null; affiliation: string | null; verification: string; verification_note: string | null;
  featured: number; fundraising_status: string | null; owner_id: number | null; is_sample: number;
  deck_file?: string | null; deck_visibility?: string; logo?: string | null;
  created_at: string; verified_at: string | null;
};

export type EventRow = {
  id: number; slug: string; title_en: string; title_ar: string | null; summary_en: string; summary_ar: string | null;
  type: string; format: string; city: string; venue: string; starts_at: string; ends_at: string; capacity: number;
  status: string; agenda_json: string; speakers_json: string; is_sample: number; registered: number; organizer_id?: number | null;
};

export type Opportunity = {
  id: number; title_en: string; title_ar: string | null; org_name: string; category: string; city: string;
  stage: string; deadline: string; apply_url: string; description_en: string; description_ar: string | null;
  status: string; startup_id: number | null; is_sample: number; created_at: string; startup_slug?: string | null; apply_mode?: string;
};

const PUBLIC_STARTUP = "verification IN ('verified','self_reported','pending')";

export const STARTUP_SORTS = ["recommended", "recent", "name"] as const;
export type StartupSort = (typeof STARTUP_SORTS)[number];

export type StartupFilters = {
  q?: string; sector?: string; city?: string; stage?: string; team?: string; verified?: boolean;
  sort?: StartupSort; lang?: "en" | "ar";
};


export function listStartups(f: StartupFilters = {}): Startup[] {
  const where = [PUBLIC_STARTUP];
  const args: (string | number)[] = [];
  if (f.sector) { where.push("sector = ?"); args.push(f.sector); }
  if (f.city) { where.push("city = ?"); args.push(f.city); }
  if (f.stage) { where.push("stage = ?"); args.push(f.stage); }
  if (f.team) { where.push("team_size = ?"); args.push(f.team); }
  if (f.verified) where.push("verification = 'verified'");
  const rows = db()
    .prepare(
      `SELECT * FROM startups WHERE ${where.join(" AND ")}
       ORDER BY ${
         f.sort === "recent"
           ? "verified_at IS NULL, verified_at DESC, created_at DESC"
           : "(verification = 'verified') DESC, featured DESC, name_en"
       }`,
    )
    .all(...args) as Startup[];
  const q = f.q ? normalizeArabic(f.q) : "";
  const matched = q
    ? rows.filter((s) =>
        [s.name_en, s.name_ar, s.tagline_en, s.tagline_ar, s.about_en, s.about_ar, s.sector, s.city]
          .filter(Boolean)
          .some((v) => normalizeArabic(String(v)).includes(q)),
      )
    : rows;
  if (f.sort !== "name") return matched;
  // Alphabetical in the reader's language (Arabic names fall back to English when missing).
  const lang = f.lang ?? "en";
  const nameOf = (s: Startup) => (lang === "ar" && s.name_ar ? s.name_ar : s.name_en);
  return [...matched].sort((a, b) => nameOf(a).localeCompare(nameOf(b), lang));
}

export function featuredStartups(limit = 3): Startup[] {
  return db()
    .prepare("SELECT * FROM startups WHERE verification = 'verified' ORDER BY featured DESC, verified_at DESC LIMIT ?")
    .all(limit) as Startup[];
}

export function getStartup(slug: string): Startup | undefined {
  return db().prepare(`SELECT * FROM startups WHERE slug = ? AND ${PUBLIC_STARTUP}`).get(slug) as Startup | undefined;
}

export function getStartupById(id: number): Startup | undefined {
  return db().prepare("SELECT * FROM startups WHERE id = ?").get(id) as Startup | undefined;
}

export function startupTeam(id: number) {
  return db()
    .prepare(
      `SELECT u.id, u.name, u.headline, u.visibility, m.title FROM startup_members m
       JOIN users u ON u.id = m.user_id WHERE m.startup_id = ?`,
    )
    .all(id) as { id: number; name: string; headline: string | null; visibility: string; title: string }[];
}

export function startupUpdates(id: number) {
  return db()
    .prepare("SELECT id, body, created_at FROM startup_updates WHERE startup_id = ? ORDER BY created_at DESC LIMIT 5")
    .all(id) as { id: number; body: string; created_at: string }[];
}

export function startupRoles(id: number): Opportunity[] {
  return db()
    .prepare("SELECT * FROM opportunities WHERE startup_id = ? AND category = 'job' AND status = 'published' AND deadline >= date('now') ORDER BY deadline")
    .all(id) as Opportunity[];
}

const EVENT_SELECT = `SELECT e.*, (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registered FROM events e`;

export function upcomingEvents(limit = 50): EventRow[] {
  return db()
    .prepare(`${EVENT_SELECT} WHERE e.status = 'published' AND e.ends_at >= ? ORDER BY e.starts_at LIMIT ?`)
    .all(new Date().toISOString().slice(0, 19), limit) as EventRow[];
}

export function pastEvents(limit = 20): EventRow[] {
  return db()
    .prepare(`${EVENT_SELECT} WHERE e.status = 'published' AND e.ends_at < ? ORDER BY e.starts_at DESC LIMIT ?`)
    .all(new Date().toISOString().slice(0, 19), limit) as EventRow[];
}

export function getEvent(slug: string): EventRow | undefined {
  return db().prepare(`${EVENT_SELECT} WHERE e.slug = ? AND e.status = 'published'`).get(slug) as EventRow | undefined;
}

export function allEvents(): EventRow[] {
  return db().prepare(`${EVENT_SELECT} ORDER BY e.starts_at DESC`).all() as EventRow[];
}

export function userRegistration(eventId: number, userId: number) {
  return db()
    .prepare("SELECT * FROM event_registrations WHERE event_id = ? AND user_id = ?")
    .get(eventId, userId) as { ticket_code: string; checked_in_at: string | null } | undefined;
}

/**
 * Plan §4.6: closed opportunities are archived automatically. Runs at most once a minute when the
 * listing is read (and from the scheduled job), so no separate worker is needed.
 */
export function archiveExpiredOpportunities(force = false): number {
  const g = globalThis as { __mixlatArchivedAt?: number };
  if (!force && g.__mixlatArchivedAt && Date.now() - g.__mixlatArchivedAt < 60_000) return 0;
  g.__mixlatArchivedAt = Date.now();
  const r = db().prepare("UPDATE opportunities SET status = 'archived' WHERE status = 'published' AND deadline < date('now')").run();
  if (r.changes) {
    db().prepare("INSERT INTO audit_log (actor_id, action, target_type, target_id, detail, created_at) VALUES (NULL, 'opportunity.auto_archive', 'opportunity', NULL, ?, ?)")
      .run(String(r.changes), nowIso());
  }
  return Number(r.changes);
}

export type OppFilters = { category?: string; city?: string; stage?: string; q?: string; closes?: string };

/** "Closes within" choices (days) for the opportunities filter, plan §4.6. */
export const CLOSES_WITHIN = ["7", "30", "90"] as const;

export function listOpportunities(f: OppFilters = {}, limit = 100): Opportunity[] {
  archiveExpiredOpportunities();
  const where = ["o.status = 'published'", "o.deadline >= date('now')"];
  const args: (string | number)[] = [];
  if (f.category) { where.push("o.category = ?"); args.push(f.category); }
  if (f.city) { where.push("o.city = ?"); args.push(f.city); }
  if (f.stage) { where.push("(o.stage = ? OR o.stage = 'any')"); args.push(f.stage); }
  if (f.closes && (CLOSES_WITHIN as readonly string[]).includes(f.closes)) { where.push("o.deadline <= date('now', ?)"); args.push(`+${f.closes} day`); }
  const rows = db()
    .prepare(
      `SELECT o.*, s.slug AS startup_slug FROM opportunities o LEFT JOIN startups s ON s.id = o.startup_id
       WHERE ${where.join(" AND ")} ORDER BY o.deadline LIMIT ?`,
    )
    .all(...args, limit) as Opportunity[];
  if (!f.q) return rows;
  const q = normalizeArabic(f.q);
  return rows.filter((o) =>
    [o.title_en, o.title_ar, o.org_name, o.description_en, o.description_ar].filter(Boolean)
      .some((v) => normalizeArabic(String(v)).includes(q)),
  );
}

export function opportunityCounts(): Record<string, number> {
  const rows = db()
    .prepare("SELECT category, COUNT(*) AS n FROM opportunities WHERE status = 'published' AND deadline >= date('now') GROUP BY category")
    .all() as { category: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

export function homeStats() {
  const one = (sql: string, ...a: (string | number)[]) => (db().prepare(sql).get(...a) as { n: number }).n;
  const nowTs = new Date().toISOString().slice(0, 19);
  return {
    startups: one("SELECT COUNT(*) AS n FROM startups WHERE verification = 'verified'"),
    events: one("SELECT COUNT(*) AS n FROM events WHERE status = 'published' AND ends_at >= ?", nowTs),
    opportunities: one("SELECT COUNT(*) AS n FROM opportunities WHERE status = 'published' AND deadline >= date('now')"),
    cities: one("SELECT COUNT(DISTINCT city) AS n FROM startups WHERE verification IN ('verified','self_reported','pending')"),
  };
}

export function daysUntil(dateIso: string) {
  const end = new Date(`${dateIso.slice(0, 10)}T23:59:59`);
  return Math.ceil((end.getTime() - Date.now()) / 86400_000) - 1;
}

export type PublicPerson = { id: number; name: string; headline: string | null; city: string | null; bio: string | null; visibility: string; founder_verification?: string };

export function getPerson(id: number): PublicPerson | undefined {
  return db().prepare("SELECT id, name, headline, city, bio, visibility, founder_verification FROM users WHERE id = ?").get(id) as PublicPerson | undefined;
}

/** Public startups a member belongs to (owner or team). */
export function personStartups(userId: number): (Startup & { title: string | null })[] {
  return db()
    .prepare(
      `SELECT s.*, m.title FROM startups s LEFT JOIN startup_members m ON m.startup_id = s.id AND m.user_id = ?
       WHERE ${PUBLIC_STARTUP} AND (m.user_id IS NOT NULL OR s.owner_id = ?) ORDER BY s.name_en`,
    )
    .all(userId, userId) as (Startup & { title: string | null })[];
}

/** Profile visibility rule (plan §4.2): public → anyone; members → signed-in; private → the member and admins. */
export function canViewPerson(p: { id: number; visibility: string }, viewer: { id: number; roles: string[] } | null) {
  if (viewer && (viewer.id === p.id || viewer.roles.includes("admin"))) return true;
  if (p.visibility === "public") return true;
  if (p.visibility === "members") return !!viewer;
  return false;
}

/** Anonymous search log for admin analytics; ignores empty and very long queries. */
export function logSearch(area: string, q: string, results: number, lang: string) {
  const clean = q.trim().toLowerCase().slice(0, 80);
  if (clean.length < 2) return;
  db().prepare("INSERT INTO search_log (area, q, results, lang, created_at) VALUES (?, ?, ?, ?, ?)").run(area, clean, results, lang, nowIso());
}

export type Announcement = {
  id: number; title_en: string; title_ar: string | null; body_en: string; body_ar: string | null; link: string | null;
  show_banner: number; status: string; published_at: string | null; created_at: string;
  image_id?: number | null; image_file?: string | null; image_alt_en?: string | null; image_alt_ar?: string | null; image_w?: number | null; image_h?: number | null;
};

export function publishedAnnouncements(limit = 20): Announcement[] {
  return db()
    .prepare(`SELECT a.*, m.file AS image_file, m.alt_en AS image_alt_en, m.alt_ar AS image_alt_ar, m.width AS image_w, m.height AS image_h
              FROM announcements a LEFT JOIN media m ON m.id = a.image_id WHERE a.status = 'published' ORDER BY a.published_at DESC LIMIT ?`)
    .all(limit) as Announcement[];
}

export function bannerAnnouncement(): Announcement | undefined {
  return db()
    .prepare("SELECT * FROM announcements WHERE status = 'published' AND show_banner = 1 ORDER BY published_at DESC LIMIT 1")
    .get() as Announcement | undefined;
}

export type Partner = {
  id: number; slug: string; name_en: string; name_ar: string | null; kind: string; website: string | null;
  description_en: string; description_ar: string | null; logo: string | null; logo_consent: number;
  consent_ref: string | null; consent_at: string | null; status: string; sort: number; created_at: string;
};

/** Public showcase: only published partners, and publishing requires recorded written consent (plan §4.1). */
export function publishedPartners(): Partner[] {
  return db().prepare("SELECT * FROM partners WHERE status = 'published' AND logo_consent = 1 ORDER BY sort, name_en").all() as Partner[];
}

export function getPartner(slug: string): Partner | undefined {
  return db().prepare("SELECT * FROM partners WHERE slug = ? AND status = 'published' AND logo_consent = 1").get(slug) as Partner | undefined;
}
