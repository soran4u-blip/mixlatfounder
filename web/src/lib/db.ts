import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { sampleDataEnabled, seedDatabase, seedProgramsAndEcosystem } from "./seed";

/**
 * Local development database (Node's built-in SQLite).
 * The schema sticks to portable SQL so it can move to PostgreSQL (plan §7)
 * by swapping this module for a Postgres client; callers only use the
 * helpers in ./data.ts.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = process.env.MIXLAT_DB_FILE ?? path.join(DATA_DIR, "mixlat.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  headline TEXT,
  bio TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  visibility TEXT NOT NULL DEFAULT 'members',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE IF NOT EXISTS startups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  tagline_en TEXT NOT NULL,
  tagline_ar TEXT,
  about_en TEXT NOT NULL,
  about_ar TEXT,
  sector TEXT NOT NULL,
  city TEXT NOT NULL,
  stage TEXT NOT NULL,
  team_size TEXT NOT NULL,
  business_model TEXT NOT NULL,
  website TEXT,
  founded_year INTEGER,
  brand_color TEXT NOT NULL DEFAULT '#0D3B43',
  registration_no TEXT,
  affiliation TEXT,
  verification TEXT NOT NULL DEFAULT 'self_reported',
  verification_note TEXT,
  featured INTEGER NOT NULL DEFAULT 0,
  fundraising_status TEXT,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS startup_members (
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  PRIMARY KEY (startup_id, user_id)
);

CREATE TABLE IF NOT EXISTS startup_updates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  summary_en TEXT NOT NULL,
  summary_ar TEXT,
  type TEXT NOT NULL,
  format TEXT NOT NULL,
  city TEXT NOT NULL,
  venue TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'published',
  agenda_json TEXT NOT NULL DEFAULT '[]',
  speakers_json TEXT NOT NULL DEFAULT '[]',
  organizer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  ticket_code TEXT NOT NULL UNIQUE,
  checked_in_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (event_id, email)
);

CREATE TABLE IF NOT EXISTS opportunities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  org_name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'any',
  deadline TEXT NOT NULL,
  apply_url TEXT NOT NULL,
  description_en TEXT NOT NULL,
  description_ar TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  startup_id INTEGER REFERENCES startups(id) ON DELETE SET NULL,
  submitted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  submitter_email TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS partner_inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  kind TEXT NOT NULL,
  website TEXT,
  description_en TEXT NOT NULL,
  description_ar TEXT,
  logo TEXT,
  logo_consent INTEGER NOT NULL DEFAULT 0,
  consent_ref TEXT,
  consent_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  sort INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS partner_intros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  inquiry_id INTEGER NOT NULL REFERENCES partner_inquiries(id) ON DELETE CASCADE,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'proposed',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE (inquiry_id, startup_id)
);

CREATE TABLE IF NOT EXISTS partner_members (
  partner_id INTEGER NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (partner_id, user_id)
);

CREATE TABLE IF NOT EXISTS partner_opportunities (
  partner_id INTEGER NOT NULL REFERENCES partners(id) ON DELETE CASCADE,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (partner_id, opportunity_id)
);

CREATE INDEX IF NOT EXISTS idx_partner_members_user ON partner_members(user_id);
CREATE INDEX IF NOT EXISTS idx_partner_opportunities_partner ON partner_opportunities(partner_id);

CREATE TABLE IF NOT EXISTS pages (
  slug TEXT PRIMARY KEY,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  body_en TEXT NOT NULL,
  body_ar TEXT,
  is_draft INTEGER NOT NULL DEFAULT 1,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file TEXT NOT NULL,
  alt_en TEXT NOT NULL,
  alt_ar TEXT,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  bytes INTEGER NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intro_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS form_drafts (
  token TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS startup_invites (
  token_hash TEXT PRIMARY KEY,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

-- Anonymous search log for the admin analytics (no user id, no IP).
CREATE TABLE IF NOT EXISTS search_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area TEXT NOT NULL,
  q TEXT NOT NULL,
  results INTEGER NOT NULL,
  lang TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_search_log_time ON search_log (created_at);

-- Every outgoing email. Bodies are kept only when no provider is configured (local dev), never in production.
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS magic_links (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  body_en TEXT NOT NULL,
  body_ar TEXT,
  link TEXT,
  show_banner INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  published_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS opportunity_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  link TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  UNIQUE (opportunity_id, email)
);

-- Founder → mentor requests (plan §4.7). 'open' requests count toward the 2-active limit.
CREATE TABLE IF NOT EXISTS mentorship_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mentor_id TEXT NOT NULL,
  startup_name TEXT,
  topic TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mentorship_user ON mentorship_requests (user_id, status);

-- Programs hub: vetted mentors and media (ids are stable text keys used in URLs and requests).
CREATE TABLE IF NOT EXISTS mentors (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name_en TEXT NOT NULL,
  name_ar TEXT,
  initials_en TEXT NOT NULL,
  initials_ar TEXT,
  role_en TEXT NOT NULL,
  role_ar TEXT,
  expertise TEXT NOT NULL,
  city TEXT NOT NULL,
  bio_en TEXT NOT NULL,
  bio_ar TEXT,
  availability_en TEXT NOT NULL,
  availability_ar TEXT,
  brand_color TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'vetted',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mentors_user ON mentors (user_id);

CREATE TABLE IF NOT EXISTS media_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  kind_en TEXT NOT NULL,
  kind_ar TEXT,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  summary_en TEXT NOT NULL,
  summary_ar TEXT,
  guest_en TEXT NOT NULL,
  guest_ar TEXT,
  duration_en TEXT NOT NULL,
  duration_ar TEXT,
  cover_image TEXT,
  url TEXT,
  sponsored INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
  is_sample INTEGER NOT NULL DEFAULT 0,
  published_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Accelerator cohorts and the applications founders send to them.
CREATE TABLE IF NOT EXISTS cohorts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  partner_id INTEGER REFERENCES partners(id) ON DELETE SET NULL,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  summary_en TEXT NOT NULL,
  summary_ar TEXT,
  city TEXT NOT NULL,
  stage TEXT NOT NULL,
  deadline TEXT NOT NULL,
  starts_at TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cohort_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cohort_id INTEGER NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  startup_id INTEGER REFERENCES startups(id) ON DELETE SET NULL,
  startup_name TEXT NOT NULL,
  stage TEXT NOT NULL,
  city TEXT NOT NULL,
  traction TEXT,
  pitch TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'applied',
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (cohort_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_cohort_apps_user ON cohort_applications (user_id);

-- Investors apply with a profile; admins verify it, which grants the investor role.
CREATE TABLE IF NOT EXISTS investor_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  org_name TEXT NOT NULL,
  investor_kind TEXT NOT NULL,
  thesis_en TEXT NOT NULL,
  thesis_ar TEXT,
  sectors_json TEXT NOT NULL DEFAULT '[]',
  stages_json TEXT NOT NULL DEFAULT '[]',
  cities_json TEXT NOT NULL DEFAULT '[]',
  website TEXT,
  evidence TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  review_note TEXT,
  is_sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  verified_at TEXT
);

-- Private, expiring pitch-deck links and investors' requests for deck access.
CREATE TABLE IF NOT EXISTS deck_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  last_viewed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_deck_links_startup ON deck_links (startup_id, created_at);

CREATE TABLE IF NOT EXISTS deck_access_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_deck_requests ON deck_access_requests (startup_id, user_id, status);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title_en TEXT NOT NULL,
  title_ar TEXT,
  body_en TEXT,
  body_ar TEXT,
  href TEXT,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, read_at, created_at);

-- Investment-readiness checklist ticks per startup (one row per completed item).
CREATE TABLE IF NOT EXISTS startup_readiness (
  startup_id INTEGER NOT NULL REFERENCES startups(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  completed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (startup_id, item_id)
);

-- Saved startups, events and opportunities. target_id points at the table named by target_type.
CREATE TABLE IF NOT EXISTS user_bookmarks (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_startups_filters ON startups (verification, sector, city, stage);
CREATE INDEX IF NOT EXISTS idx_opps_status ON opportunities (status, category, deadline);
CREATE INDEX IF NOT EXISTS idx_events_start ON events (status, starts_at);
`;

type GlobalWithDb = typeof globalThis & { __mixlatDb?: DatabaseSync };

export function db(): DatabaseSync {
  const g = globalThis as GlobalWithDb;
  if (g.__mixlatDb) return g.__mixlatDb;

  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const conn = new DatabaseSync(DB_FILE);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  conn.exec(SCHEMA);
  migrate(conn);

  const row = conn.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (row.n === 0) seedDatabase(conn);

  g.__mixlatDb = conn;
  return conn;
}

export const nowIso = () => new Date().toISOString();

/** Run several statements atomically. */
export function tx<T>(fn: () => T): T {
  const conn = db();
  conn.exec("BEGIN");
  try {
    const out = fn();
    conn.exec("COMMIT");
    return out;
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  }
}

/** Additive column changes for databases created before the column existed. */
function migrate(conn: DatabaseSync) {
  const has = (table: string, col: string) =>
    (conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((r) => r.name === col);
  if (!has("sessions", "user_agent")) conn.exec("ALTER TABLE sessions ADD COLUMN user_agent TEXT");
  if (!has("event_registrations", "remind")) conn.exec("ALTER TABLE event_registrations ADD COLUMN remind INTEGER NOT NULL DEFAULT 0");
  if (!has("event_registrations", "lang")) conn.exec("ALTER TABLE event_registrations ADD COLUMN lang TEXT");
  if (!has("event_registrations", "reminded_at")) conn.exec("ALTER TABLE event_registrations ADD COLUMN reminded_at TEXT");
  if (!has("opportunities", "apply_mode")) conn.exec("ALTER TABLE opportunities ADD COLUMN apply_mode TEXT NOT NULL DEFAULT 'external'");
  if (!has("startups", "deck_file")) conn.exec("ALTER TABLE startups ADD COLUMN deck_file TEXT");
  if (!has("startups", "deck_visibility")) conn.exec("ALTER TABLE startups ADD COLUMN deck_visibility TEXT NOT NULL DEFAULT 'investors'");
  if (!has("startups", "logo")) conn.exec("ALTER TABLE startups ADD COLUMN logo TEXT");
  if (!has("users", "founder_verification")) conn.exec("ALTER TABLE users ADD COLUMN founder_verification TEXT NOT NULL DEFAULT 'none'");
  if (!has("users", "founder_evidence")) conn.exec("ALTER TABLE users ADD COLUMN founder_evidence TEXT");
  if (!has("users", "founder_note")) conn.exec("ALTER TABLE users ADD COLUMN founder_note TEXT");
  if (!has("announcements", "image_id")) conn.exec("ALTER TABLE announcements ADD COLUMN image_id INTEGER REFERENCES media(id) ON DELETE SET NULL");
  if (!has("events", "review_note")) conn.exec("ALTER TABLE events ADD COLUMN review_note TEXT");
  if (!has("users", "disabled_at")) conn.exec("ALTER TABLE users ADD COLUMN disabled_at TEXT");
  // What a would-be mentor sent with their application (LinkedIn, experience), and the team's reply.
  if (!has("mentors", "evidence")) conn.exec("ALTER TABLE mentors ADD COLUMN evidence TEXT");
  if (!has("mentors", "review_note")) conn.exec("ALTER TABLE mentors ADD COLUMN review_note TEXT");
  // Profile details for the people directory: skills, a CV/portfolio link, and whether they are looking for work.
  if (!has("users", "skills")) conn.exec("ALTER TABLE users ADD COLUMN skills TEXT");
  if (!has("users", "cv_url")) conn.exec("ALTER TABLE users ADD COLUMN cv_url TEXT");
  if (!has("users", "open_to_work")) conn.exec("ALTER TABLE users ADD COLUMN open_to_work INTEGER NOT NULL DEFAULT 0");
  // Structured fundraising details (only shown to vetted investors, admins and the startup's team).
  if (!has("startups", "raise_round")) conn.exec("ALTER TABLE startups ADD COLUMN raise_round TEXT");
  if (!has("startups", "raise_amount_usd")) conn.exec("ALTER TABLE startups ADD COLUMN raise_amount_usd INTEGER");
  if (!has("startups", "raise_use")) conn.exec("ALTER TABLE startups ADD COLUMN raise_use TEXT");
  if (!has("startups", "raise_instrument")) conn.exec("ALTER TABLE startups ADD COLUMN raise_instrument TEXT");
  if (!has("startups", "raise_valuation_usd")) conn.exec("ALTER TABLE startups ADD COLUMN raise_valuation_usd INTEGER");
  if (!has("startups", "raise_traction")) conn.exec("ALTER TABLE startups ADD COLUMN raise_traction TEXT");
  if (!has("startups", "raise_close")) conn.exec("ALTER TABLE startups ADD COLUMN raise_close TEXT");
  // Why the moderators did not publish an opportunity (shown to the person who submitted it).
  if (!has("opportunities", "review_note")) conn.exec("ALTER TABLE opportunities ADD COLUMN review_note TEXT");
  // Team members who may edit the startup ("manager") or are only listed on it ("member").
  if (!has("startup_members", "role")) conn.exec("ALTER TABLE startup_members ADD COLUMN role TEXT NOT NULL DEFAULT 'manager'");
  if (!has("users", "email_verified_at")) {
    conn.exec("ALTER TABLE users ADD COLUMN email_verified_at TEXT");
    // Accounts that existed before email checks were added are treated as confirmed.
    conn.exec("UPDATE users SET email_verified_at = created_at");
  }

  if (!has("mentorship_requests", "scheduled_at")) conn.exec("ALTER TABLE mentorship_requests ADD COLUMN scheduled_at TEXT");
  if (!has("mentorship_requests", "meeting_url")) conn.exec("ALTER TABLE mentorship_requests ADD COLUMN meeting_url TEXT");
  if (!has("mentorship_requests", "mentor_note")) conn.exec("ALTER TABLE mentorship_requests ADD COLUMN mentor_note TEXT");
  if (!has("mentorship_requests", "updated_at")) conn.exec("ALTER TABLE mentorship_requests ADD COLUMN updated_at TEXT");
  if (!has("outbox", "channel")) conn.exec("ALTER TABLE outbox ADD COLUMN channel TEXT NOT NULL DEFAULT 'email'");
  // Populate new Programs/Investor/Cohort tables on upgraded DBs unless sample data was already deleted.
  const usersExist = (conn.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number }).n > 0;
  const samplesDeleted = !!conn.prepare("SELECT 1 FROM audit_log WHERE action = 'system.delete_samples' LIMIT 1").get();
  if (usersExist && !samplesDeleted && sampleDataEnabled()) {
    seedProgramsAndEcosystem(conn);
  }
}
