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
  raise_round?: string | null; raise_amount_usd?: number | null; raise_use?: string | null;
  raise_instrument?: string | null; raise_valuation_usd?: number | null; raise_traction?: string | null; raise_close?: string | null;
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
      `SELECT u.id, u.name, u.headline, u.visibility, m.title, m.role FROM startup_members m
       JOIN users u ON u.id = m.user_id WHERE m.startup_id = ?`,
    )
    .all(id) as { id: number; name: string; headline: string | null; visibility: string; title: string; role: "manager" | "member" }[];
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

/** A public event page: published events, plus cancelled ones so old links explain what happened. */
export function getEvent(slug: string): EventRow | undefined {
  return db().prepare(`${EVENT_SELECT} WHERE e.slug = ? AND e.status IN ('published', 'cancelled')`).get(slug) as EventRow | undefined;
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

export type PublicPerson = {
  id: number; name: string; headline: string | null; city: string | null; bio: string | null; visibility: string; founder_verification?: string;
  skills?: string | null; cv_url?: string | null; open_to_work?: number; kind?: "founder" | "mentor" | "investor" | "member";
};

/** What a person is on Mixlat, for the label above their name: founders own or run a startup; otherwise mentor, investor or member. */
const PERSON_KIND = `CASE
  WHEN EXISTS (SELECT 1 FROM startups s WHERE s.owner_id = u.id) OR EXISTS (SELECT 1 FROM startup_members m WHERE m.user_id = u.id) THEN 'founder'
  WHEN EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'mentor') THEN 'mentor'
  WHEN EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'investor') THEN 'investor'
  ELSE 'member' END`;

export function getPerson(id: number): PublicPerson | undefined {
  return db()
    .prepare(`SELECT u.id, u.name, u.headline, u.city, u.bio, u.visibility, u.founder_verification, u.skills, u.cv_url, u.open_to_work, ${PERSON_KIND} AS kind
              FROM users u WHERE u.id = ? AND u.disabled_at IS NULL`)
    .get(id) as PublicPerson | undefined;
}

/** The people directory: public profiles for everyone, members-only profiles for signed-in members. */
export function listPeople(f: { q?: string; city?: string; kind?: string; openToWork?: boolean; signedIn: boolean }): PublicPerson[] {
  const where = [f.signedIn ? "u.visibility IN ('public', 'members')" : "u.visibility = 'public'", "u.disabled_at IS NULL"];
  const args: (string | number)[] = [];
  if (f.q) {
    where.push("(u.name LIKE ? OR u.headline LIKE ? OR u.skills LIKE ?)");
    const like = `%${f.q.replace(/[%_]/g, "")}%`;
    args.push(like, like, like);
  }
  if (f.city) { where.push("u.city = ?"); args.push(f.city); }
  if (f.openToWork) where.push("u.open_to_work = 1");
  const rows = db()
    .prepare(`SELECT * FROM (SELECT u.id, u.name, u.headline, u.city, u.bio, u.visibility, u.founder_verification, u.skills, u.cv_url, u.open_to_work, ${PERSON_KIND} AS kind
              FROM users u WHERE ${where.join(" AND ")}) ${f.kind ? "WHERE kind = ?" : ""} ORDER BY open_to_work DESC, name LIMIT 90`)
    .all(...args, ...(f.kind ? [f.kind] : [])) as PublicPerson[];
  return rows.map((r) => ({ ...r }));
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


import type { Cohort, MediaItem, Mentor } from "./programs";

export function listMentors(includeAll = false): Mentor[] {
  const where = includeAll ? "" : "WHERE status = 'vetted'";
  const rows = db().prepare(`SELECT * FROM mentors ${where} ORDER BY is_sample ASC, name_en ASC`).all() as {
    id: string; user_id: number | null; name_en: string; name_ar: string | null; initials_en: string; initials_ar: string | null;
    role_en: string; role_ar: string | null; expertise: Mentor["expertise"]; city: string; bio_en: string; bio_ar: string | null;
    availability_en: string; availability_ar: string | null; brand_color: string; status: string; is_sample: number; evidence?: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    nameEn: r.name_en,
    nameAr: r.name_ar ?? r.name_en,
    initialsEn: r.initials_en,
    initialsAr: r.initials_ar ?? r.initials_en,
    roleEn: r.role_en,
    roleAr: r.role_ar ?? r.role_en,
    expertise: r.expertise,
    city: r.city,
    bioEn: r.bio_en,
    bioAr: r.bio_ar ?? r.bio_en,
    availabilityEn: r.availability_en,
    availabilityAr: r.availability_ar ?? r.availability_en,
    brandColor: r.brand_color,
    status: r.status,
    isSample: r.is_sample,
    evidence: includeAll ? (r.evidence ?? null) : undefined,
  }));
}

export function listMediaItems(includeAll = false): MediaItem[] {
  const where = includeAll ? "" : "WHERE status = 'published'";
  const rows = db().prepare(`SELECT * FROM media_items ${where} ORDER BY published_at DESC, created_at DESC`).all() as {
    id: string; kind: string; kind_en: string; kind_ar: string | null; title_en: string; title_ar: string | null;
    summary_en: string; summary_ar: string | null; guest_en: string; guest_ar: string | null;
    duration_en: string; duration_ar: string | null; cover_image: string | null; url: string | null;
    sponsored: number; status: string; is_sample: number; published_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    kindEn: r.kind_en,
    kindAr: r.kind_ar ?? r.kind_en,
    titleEn: r.title_en,
    titleAr: r.title_ar ?? r.title_en,
    summaryEn: r.summary_en,
    summaryAr: r.summary_ar ?? r.summary_en,
    guestOrAuthor: r.guest_en,
    guestOrAuthorAr: r.guest_ar ?? r.guest_en,
    durationOrRead: r.duration_en,
    durationOrReadAr: r.duration_ar ?? r.duration_en,
    publishedAt: r.published_at,
    sponsored: !!r.sponsored,
    coverImage: r.cover_image || "/images/mixlat_founders_collaboration_1796931696307.webp",
    url: r.url,
    status: r.status,
    isSample: r.is_sample,
  }));
}

export function listCohorts(includeAll = false): Cohort[] {
  const where = includeAll ? "" : "WHERE c.status = 'open'";
  const rows = db().prepare(
    `SELECT c.*, p.name_en AS partner_name_en, p.name_ar AS partner_name_ar
     FROM cohorts c LEFT JOIN partners p ON p.id = c.partner_id
     ${where} ORDER BY c.deadline ASC, c.created_at DESC`
  ).all() as {
    id: number; slug: string; partner_id: number | null; partner_name_en: string | null; partner_name_ar: string | null;
    title_en: string; title_ar: string | null; summary_en: string; summary_ar: string | null;
    city: string; stage: string; deadline: string; starts_at: string | null; status: string; is_sample: number;
  }[];
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    partnerId: r.partner_id,
    partnerNameEn: r.partner_name_en,
    partnerNameAr: r.partner_name_ar,
    titleEn: r.title_en,
    titleAr: r.title_ar ?? r.title_en,
    summaryEn: r.summary_en,
    summaryAr: r.summary_ar ?? r.summary_en,
    city: r.city,
    stage: r.stage,
    deadline: r.deadline,
    startsAt: r.starts_at,
    status: r.status,
    isSample: r.is_sample,
  }));
}

export function startupReadinessItems(startupId: number): string[] {
  return (
    db().prepare("SELECT item_id FROM startup_readiness WHERE startup_id = ?").all(startupId) as { item_id: string }[]
  ).map((r) => r.item_id);
}

export function isBookmarked(userId: number, targetType: "startup" | "event" | "opportunity", targetId: number): boolean {
  return !!db()
    .prepare("SELECT 1 FROM user_bookmarks WHERE user_id = ? AND target_type = ? AND target_id = ?")
    .get(userId, targetType, targetId);
}

export function userBookmarkSet(userId: number, targetType: "startup" | "event" | "opportunity"): Set<number> {
  const rows = db()
    .prepare("SELECT target_id FROM user_bookmarks WHERE user_id = ? AND target_type = ?")
    .all(userId, targetType) as { target_id: number }[];
  return new Set(rows.map((r) => r.target_id));
}

export type NotificationRow = {
  id: number; kind: string; title_en: string; title_ar: string | null;
  body_en: string | null; body_ar: string | null; href: string | null;
  read_at: string | null; created_at: string;
};

export function unreadNotificationCount(userId: number): number {
  const row = db().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL").get(userId) as { n: number };
  return row.n;
}

export function userNotifications(userId: number, limit = 25): NotificationRow[] {
  return db()
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY read_at IS NOT NULL, created_at DESC LIMIT ?")
    .all(userId, limit) as NotificationRow[];
}

export function notifyUser(
  userId: number,
  n: { kind: string; titleEn: string; titleAr?: string; bodyEn?: string; bodyAr?: string; href?: string },
) {
  db()
    .prepare("INSERT INTO notifications (user_id, kind, title_en, title_ar, body_en, body_ar, href, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(userId, n.kind, n.titleEn, n.titleAr ?? n.titleEn, n.bodyEn ?? null, n.bodyAr ?? n.bodyEn ?? null, n.href ?? null, nowIso());
}

export type InvestorDirectoryRow = {
  user_id: number; name: string; headline: string | null; city: string | null; visibility: string;
  org_name: string; investor_kind: string; thesis_en: string; thesis_ar: string | null;
  sectors_json: string; stages_json: string; cities_json: string; website: string | null;
  status: string; is_sample: number; verified_at: string | null;
};

export function listVerifiedInvestors(filters: { q?: string; kind?: string; sector?: string; city?: string } = {}): InvestorDirectoryRow[] {
  const rows = db().prepare(
    `SELECT ip.*, u.name, u.headline, u.city, u.visibility
     FROM investor_profiles ip JOIN users u ON u.id = ip.user_id
     WHERE ip.status = 'verified'
     ORDER BY ip.is_sample ASC, ip.verified_at DESC, ip.org_name ASC`
  ).all() as InvestorDirectoryRow[];
  const q = filters.q ? normalizeArabic(filters.q) : "";
  return rows.filter((r) => {
    if (filters.kind && r.investor_kind !== filters.kind) return false;
    if (filters.sector) {
      const s = JSON.parse(r.sectors_json) as string[];
      if (!s.includes(filters.sector)) return false;
    }
    if (filters.city) {
      const c = JSON.parse(r.cities_json) as string[];
      if (!c.includes(filters.city) && r.city !== filters.city) return false;
    }
    if (q) {
      return [r.org_name, r.name, r.thesis_en, r.thesis_ar, r.headline].filter(Boolean).some((v) => normalizeArabic(String(v)).includes(q));
    }
    return true;
  });
}

/**
 * The one rule for who may open a startup's pitch deck, used by the profile page, the investor portal and the
 * download API: the owner, the team and admins always; verified investors always (their role is removed if they
 * are rejected); every signed-in member when the owner chose "members"; anyone else only with an approved request.
 */
export function canViewDeck(
  user: { id: number; roles: string[] } | null,
  s: { id: number; owner_id: number | null; deck_file?: string | null; deck_visibility?: string | null },
): boolean {
  if (!user || !s.deck_file) return false;
  if (s.owner_id === user.id || user.roles.includes("admin") || user.roles.includes("investor")) return true;
  if (s.deck_visibility === "members") return true;
  if (db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ?").get(s.id, user.id)) return true;
  return !!db()
    .prepare("SELECT 1 FROM deck_access_requests WHERE startup_id = ? AND user_id = ? AND status = 'approved'")
    .get(s.id, user.id);
}

/**
 * Who may run a startup's page: its owner, a team member with the "manager" role, or an admin.
 * Owner-only steps (removing people, changing roles, deleting) use `s.owner_id` directly.
 */
export function canManageStartup(user: { id: number; roles: string[] } | null, s: { id: number; owner_id: number | null } | undefined | null): boolean {
  if (!user || !s) return false;
  if (s.owner_id === user.id || user.roles.includes("admin")) return true;
  return !!db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ? AND role = 'manager'").get(s.id, user.id);
}

/** Owner plus team managers: the people told about intros, applications and deck requests for a startup. */
export function startupManagerIds(startupId: number): number[] {
  return (db()
    .prepare(`SELECT owner_id AS id FROM startups WHERE id = ? AND owner_id IS NOT NULL
              UNION SELECT user_id FROM startup_members WHERE startup_id = ? AND role = 'manager'`)
    .all(startupId, startupId) as { id: number }[]).map((r) => r.id);
}

/** Startups a person owns or has joined, with their part in each. */
export function myStartups(userId: number) {
  return (db()
    .prepare(`SELECT s.id, s.slug, s.name_en, s.name_ar, s.verification, s.city, s.stage, s.owner_id,
                CASE WHEN s.owner_id = ? THEN 'owner' ELSE m.role END AS my_role, m.title AS my_title
              FROM startups s LEFT JOIN startup_members m ON m.startup_id = s.id AND m.user_id = ?
              WHERE s.owner_id = ? OR m.user_id IS NOT NULL
              ORDER BY s.owner_id = ? DESC, s.created_at DESC`)
    .all(userId, userId, userId, userId) as {
      id: number; slug: string; name_en: string; name_ar: string | null; verification: string; city: string; stage: string;
      owner_id: number | null; my_role: "owner" | "manager" | "member"; my_title: string | null;
    }[]).map((r) => ({ ...r }));
}

/** What is waiting for each staff area, for this person's roles (admin menu badges and the dashboard inbox). */
export function staffQueue(user: { id: number; roles: string[] }) {
  const n = (sql: string, ...a: (string | number)[]) => (db().prepare(sql).get(...a) as { n: number }).n;
  const admin = user.roles.includes("admin");
  const editor = admin || user.roles.includes("editor");
  const organizer = user.roles.includes("organizer");
  return {
    verification: editor
      ? n("SELECT COUNT(*) AS n FROM startups WHERE verification = 'pending'") +
        (admin ? n("SELECT COUNT(*) AS n FROM users WHERE founder_verification = 'pending'") + n("SELECT COUNT(*) AS n FROM investor_profiles WHERE status = 'pending'") : 0)
      : 0,
    opportunities: editor ? n("SELECT COUNT(*) AS n FROM opportunities WHERE status = 'pending'") : 0,
    // Admins approve events; organisers see how many of their own events still wait.
    events: admin
      ? n("SELECT COUNT(*) AS n FROM events WHERE status = 'pending'")
      : organizer ? n("SELECT COUNT(*) AS n FROM events WHERE status = 'pending' AND organizer_id = ?", user.id) : 0,
    inquiries: admin
      ? n("SELECT COUNT(*) AS n FROM partner_inquiries WHERE status = 'new'") + n("SELECT COUNT(*) AS n FROM contact_messages WHERE status = 'new'") +
        n("SELECT COUNT(*) AS n FROM mentorship_requests r JOIN mentors m ON m.id = r.mentor_id WHERE r.status = 'open' AND m.user_id IS NULL")
      : 0,
    programs: editor
      ? n("SELECT COUNT(*) AS n FROM mentors WHERE status = 'pending'") + n("SELECT COUNT(*) AS n FROM cohorts WHERE status = 'pending'")
      : 0,
  };
}
