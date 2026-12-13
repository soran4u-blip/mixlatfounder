"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import { db, nowIso, tx } from "./db";
import {
  audit, createSession, currentSessionHash, destroySession, getCurrentUser, hashSecret, hasRole, newLinkSecret, requireRole, requireUser,
} from "./auth";
import { hashPassword, verifyPassword } from "./password";
import { formatDate, isLocale, type Locale } from "./i18n";
import { getStartupById } from "./data";
import { saveDraft } from "./drafts";
import { sendMail, templates } from "./mail";
import { sendEventReminders } from "./reminders";
import { deleteFile } from "./uploads";
import { EDITABLE_PAGES } from "./legal-docs";
import { MENTOR_IDS } from "./programs";
import {
  BUSINESS_MODELS, CITIES, CONTACT_TOPICS, EVENT_FORMATS, EVENT_TYPES, INQUIRY_KINDS, OPPORTUNITY_CATEGORIES, ROLES, SECTORS,
  SELF_SERVICE_ROLES, STAGES, TEAM_SIZES, PARTNER_KINDS } from "./taxonomy";

// ---------- helpers ----------

function langOf(form: FormData): Locale {
  const v = String(form.get("lang") ?? "en");
  return isLocale(v) ? v : "en";
}

function str(form: FormData, key: string, max = 500, required = true): string {
  const v = String(form.get(key) ?? "").trim().slice(0, max);
  if (required && !v) throw new FormError("missing");
  return v;
}

function oneOf(form: FormData, key: string, allowed: Record<string, unknown>, fallback?: string): string {
  const v = String(form.get(key) ?? "");
  if (v in allowed) return v;
  if (fallback !== undefined) return fallback;
  throw new FormError("invalid");
}

function emailOf(form: FormData, key = "email") {
  const v = str(form, key, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new FormError("email");
  return v;
}

function safeUrl(v: string) {
  if (!v) return "";
  try {
    const u = new URL(v);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new FormError("url");
  }
}

class FormError extends Error {}

const hits = new Map<string, number[]>();
/** Simple in-memory rate limit for public forms (plan §7.1). Replace with a shared store in production. */
async function rateLimit(bucket: string, limit = 8, windowMs = 10 * 60_000) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) throw new FormError("rate");
  recent.push(now);
  hits.set(key, recent);
}

/** Hidden "website" field that people never fill in; bots usually do. */
function honeypot(form: FormData) {
  if (String(form.get("company_website") ?? "")) throw new FormError("spam");
}

function back(path: string, params: Record<string, string>): never {
  // Keep any #fragment at the end: the query string must come before it.
  const [base, hash] = path.split("#");
  const qs = new URLSearchParams(params).toString();
  redirect(`${base}${qs ? `${base.includes("?") ? "&" : "?"}${qs}` : ""}${hash ? `#${hash}` : ""}`);
}

async function guarded(form: FormData, path: string, fn: () => Promise<void> | void) {
  try {
    await fn();
  } catch (err) {
    if (err instanceof FormError) {
      await saveDraft(path, form);
      back(path, { error: err.message });
    }
    throw err;
  }
}

const ticketCode = () => randomBytes(6).toString("hex").toUpperCase();

function slugify(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "startup";
  let slug = base;
  let i = 2;
  while (db().prepare("SELECT 1 FROM startups WHERE slug = ?").get(slug)) slug = `${base}-${i++}`;
  return slug;
}

// ---------- auth ----------

export async function signOutAction(form: FormData) {
  await destroySession();
  redirect(`/${langOf(form)}`);
}

export async function loginAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/login`;
  let userId = 0;
  await guarded(form, path, async () => {
    await rateLimit("login", 10);
    const email = emailOf(form);
    const password = str(form, "password", 200);
    const row = db().prepare("SELECT id, password_hash FROM users WHERE email = ?").get(email) as
      | { id: number; password_hash: string } | undefined;
    if (!row || !verifyPassword(password, row.password_hash)) throw new FormError("invalid");
    userId = row.id;
  });
  await createSession(userId);
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith(`/${lang}/`) ? next : `/${lang}/account`);
}

/** Emails a 24-hour confirmation link. Not exported: internal helper. */
async function sendVerification(userId: number, email: string, lang: Locale) {
  const { token, hash } = newLinkSecret();
  db().prepare("INSERT INTO email_verifications (token_hash, user_id, email, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(hash, userId, email, new Date(Date.now() + 24 * 3600_000).toISOString(), nowIso());
  await sendMail(email, templates.verifyEmail(lang, `/${lang}/auth/verify/${token}`), "verify_email");
}

/** Opening an emailed sign-in or reset link proves the person controls the address. */
function markEmailVerified(userId: number) {
  db().prepare("UPDATE users SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL").run(nowIso(), userId);
}

/** Actions that email other people need a confirmed address (plan §4.2 account verification). */
function requireVerifiedEmail(user: { email_verified_at: string | null }) {
  if (!user.email_verified_at) throw new FormError("unverified");
}

export async function registerAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/register`;
  let userId = 0;
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("register", 5);
    const name = str(form, "name", 120);
    const email = emailOf(form);
    const password = str(form, "password", 200);
    if (password.length < 10) throw new FormError("weak");
    if (form.get("consent_terms") !== "on") throw new FormError("consent");
    const role = oneOf(form, "role", Object.fromEntries(SELF_SERVICE_ROLES.map((r) => [r, 1])), "member");
    const city = oneOf(form, "city", CITIES, "");
    if (db().prepare("SELECT 1 FROM users WHERE email = ?").get(email)) throw new FormError("exists");
    tx(() => {
      const r = db()
        .prepare("INSERT INTO users (email, name, password_hash, city, locale, visibility, created_at) VALUES (?, ?, ?, ?, ?, 'members', ?)")
        .run(email, name, hashPassword(password), city || null, lang, nowIso());
      userId = Number(r.lastInsertRowid);
      db().prepare("INSERT INTO user_roles (user_id, role) VALUES (?, 'member')").run(userId);
      if (role === "founder") db().prepare("INSERT INTO user_roles (user_id, role) VALUES (?, 'founder')").run(userId);
      const consent = db().prepare("INSERT INTO consents (user_id, kind, granted_at) VALUES (?, ?, ?)");
      consent.run(userId, "terms_privacy", nowIso());
      if (form.get("consent_marketing") === "on") consent.run(userId, "event_reminders", nowIso());
    });
    audit(userId, "user.register", "user", userId, role);
  });
  await createSession(userId);
  await sendVerification(userId, emailOf(form), lang);
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith(`/${lang}/`) ? next : `/${lang}/account?welcome=1`);
}

// ---------- account ----------

export async function updateProfileAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account`;
  await guarded(form, path, () => {
    db()
      .prepare("UPDATE users SET name = ?, headline = ?, bio = ?, phone = ?, city = ?, visibility = ? WHERE id = ?")
      .run(
        str(form, "name", 120),
        str(form, "headline", 160, false) || null,
        str(form, "bio", 1000, false) || null,
        str(form, "phone", 40, false) || null,
        oneOf(form, "city", CITIES, "") || null,
        oneOf(form, "visibility", { public: 1, members: 1, private: 1 }),
        user.id,
      );
  });
  revalidatePath(path);
  back(path, { saved: "1" });
}

export async function deleteAccountAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  if (String(form.get("confirm")) !== "DELETE") back(`/${lang}/account`, { error: "confirm" });
  if (hasRole(user, "admin")) back(`/${lang}/account`, { error: "admin_delete" });
  tx(() => {
    db().prepare("UPDATE startups SET owner_id = NULL WHERE owner_id = ?").run(user.id);
    db().prepare("DELETE FROM event_registrations WHERE user_id = ?").run(user.id);
    // Applications sent while signed in carry the member's details: remove them with the account.
    db().prepare("DELETE FROM opportunity_applications WHERE user_id = ?").run(user.id);
    db().prepare("DELETE FROM mentorship_requests WHERE user_id = ?").run(user.id);
    db().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  });
  audit(null, "user.delete_self", "user", user.id, "Right to erasure");
  await destroySession();
  redirect(`/${lang}?deleted=1`);
}

// ---------- startups ----------

export async function saveStartupAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id") ?? 0);
  const path = id ? `/${lang}/account/startups/${id}` : `/${lang}/account/startups/new`;
  let savedId = id;
  await guarded(form, path, () => {
    if (id) {
      const s = getStartupById(id);
      if (!s || (s.owner_id !== user.id && !hasRole(user, "admin"))) throw new FormError("forbidden");
    }
    const values = {
      name_en: str(form, "name_en", 80),
      name_ar: str(form, "name_ar", 80, false) || null,
      tagline_en: str(form, "tagline_en", 140),
      tagline_ar: str(form, "tagline_ar", 140, false) || null,
      about_en: str(form, "about_en", 2000),
      about_ar: str(form, "about_ar", 2000, false) || null,
      sector: oneOf(form, "sector", SECTORS),
      city: oneOf(form, "city", CITIES),
      stage: oneOf(form, "stage", STAGES),
      team_size: oneOf(form, "team_size", TEAM_SIZES),
      business_model: oneOf(form, "business_model", BUSINESS_MODELS),
      website: safeUrl(str(form, "website", 200, false)) || null,
      founded_year: Number(form.get("founded_year")) || null,
      registration_no: str(form, "registration_no", 60, false) || null,
      affiliation: str(form, "affiliation", 160, false) || null,
      fundraising_status: form.get("fundraising") === "on" ? "raising" : null,
    };
    const wantsVerification = form.get("request_verification") === "on";
    if (id) {
      db()
        .prepare(
          `UPDATE startups SET name_en=?, name_ar=?, tagline_en=?, tagline_ar=?, about_en=?, about_ar=?, sector=?, city=?,
           stage=?, team_size=?, business_model=?, website=?, founded_year=?, registration_no=?, affiliation=?, fundraising_status=?,
           verification = CASE WHEN ? AND verification IN ('self_reported','rejected') THEN 'pending' ELSE verification END
           WHERE id = ?`,
        )
        .run(...Object.values(values), wantsVerification ? 1 : 0, id);
      audit(user.id, "startup.update", "startup", id);
    } else {
      tx(() => {
        const r = db()
          .prepare(
            `INSERT INTO startups (slug, name_en, name_ar, tagline_en, tagline_ar, about_en, about_ar, sector, city, stage,
             team_size, business_model, website, founded_year, registration_no, affiliation, fundraising_status,
             verification, owner_id, created_at, brand_color)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            slugify(values.name_en), ...Object.values(values),
            wantsVerification ? "pending" : "self_reported", user.id, nowIso(),
            ["#0D3B43", "#FF5733", "#1F7A6D", "#5B4CDB", "#B5651D"][Math.floor(Math.random() * 5)],
          );
        savedId = Number(r.lastInsertRowid);
        db().prepare("INSERT INTO startup_members (startup_id, user_id, title) VALUES (?, ?, ?)")
          .run(savedId, user.id, str(form, "my_title", 60, false) || "Founder");
        db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'founder')").run(user.id);
      });
      audit(user.id, "startup.create", "startup", savedId);
    }
  });
  revalidatePath(`/${lang}/startups`);
  back(`/${lang}/account/startups/${savedId}`, { saved: "1" });
}

export async function requestIntroAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const startupId = Number(form.get("startup_id"));
  const s = getStartupById(startupId);
  if (!s) redirect(`/${lang}/startups`);
  const path = `/${lang}/startups/${s.slug}`;
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("intro", 10, 24 * 3600_000);
    const message = str(form, "message", 600);
    const dup = db()
      .prepare("SELECT 1 FROM intro_requests WHERE requester_id = ? AND startup_id = ? AND status = 'pending'")
      .get(user.id, startupId);
    if (!dup) {
      db().prepare("INSERT INTO intro_requests (requester_id, startup_id, message, created_at) VALUES (?, ?, ?, ?)")
        .run(user.id, startupId, message, nowIso());
      audit(user.id, "intro.request", "startup", startupId);
      const owner = s.owner_id ? userContact(s.owner_id) : undefined;
      if (owner) await sendMail(owner.email, templates.introNew(owner.lang, { startup: s.name_en, requester: user.name }), "intro_new");
    }
  });
  back(`${path}#request-intro`, { intro: "sent" });
}

/** Double opt-in: the founder accepts or declines; contact details are only revealed after acceptance. */
export async function decideIntroAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const decision = form.get("decision") === "accept" ? "accepted" : "declined";
  const row = db()
    .prepare("SELECT i.id, i.requester_id, s.owner_id, s.name_en FROM intro_requests i JOIN startups s ON s.id = i.startup_id WHERE i.id = ?")
    .get(id) as { id: number; requester_id: number; owner_id: number; name_en: string } | undefined;
  if (row && row.owner_id === user.id) {
    const changed = db().prepare("UPDATE intro_requests SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'").run(decision, nowIso(), id).changes;
    audit(user.id, `intro.${decision}`, "intro_request", id);
    const requester = userContact(row.requester_id);
    if (changed && requester) {
      const accepted = decision === "accepted";
      await sendMail(requester.email, templates.introDecided(requester.lang, {
        startup: row.name_en, accepted, contact: accepted ? `${user.name} <${user.email}>${user.phone ? ` · ${user.phone}` : ""}` : undefined,
      }), "intro_decided");
    }
  }
  back(`/${lang}/account`, { saved: "1" });
}

// ---------- events ----------

export async function registerForEventAction(form: FormData) {
  const lang = langOf(form);
  const eventId = Number(form.get("event_id"));
  const ev = db().prepare("SELECT id, slug, capacity, status FROM events WHERE id = ?").get(eventId) as
    | { id: number; slug: string; capacity: number; status: string } | undefined;
  if (!ev || ev.status !== "published") redirect(`/${lang}/events`);
  const path = `/${lang}/events/${ev.slug}`;
  const user = await getCurrentUser();
  let code = "";
  let created = false;
  let regEmail = "";
  await guarded(form, path, async () => {
    if (!user) {
      honeypot(form);
      await rateLimit("event-guest", 6);
    }
    const name = user ? user.name : str(form, "name", 120);
    const email = user ? user.email : emailOf(form);
    tx(() => {
      const taken = (db().prepare("SELECT COUNT(*) AS n FROM event_registrations WHERE event_id = ?").get(ev.id) as { n: number }).n;
      const existing = db().prepare("SELECT ticket_code FROM event_registrations WHERE event_id = ? AND email = ?").get(ev.id, email) as
        | { ticket_code: string } | undefined;
      if (existing) {
        if (!user) throw new FormError("already");
        code = existing.ticket_code;
        return;
      }
      if (taken >= ev.capacity) throw new FormError("full");
      code = ticketCode();
      db()
        .prepare("INSERT INTO event_registrations (event_id, user_id, name, email, ticket_code, created_at, remind, lang) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run(ev.id, user?.id ?? null, name, email, code, nowIso(), form.get("remind") === "on" ? 1 : 0, lang);
      created = true;
      regEmail = email;
    });
  });
  if (created) {
    const full = db().prepare("SELECT title_en, title_ar, venue, starts_at FROM events WHERE id = ?").get(ev.id) as
      { title_en: string; title_ar: string | null; venue: string; starts_at: string };
    await sendMail(regEmail, templates.ticket(lang, {
      title: (lang === "ar" ? full.title_ar : null) ?? full.title_en, venue: full.venue, code, slug: ev.slug,
      when: formatDate(full.starts_at, lang, { dateStyle: "full", timeStyle: "short" }),
    }), "ticket");
  }
  revalidatePath(path);
  redirect(`/${lang}/tickets/${code}`);
}

// ---------- opportunities & partners ----------

export async function submitOpportunityAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/opportunities/submit`;
  const user = await getCurrentUser();
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("opportunity", 5);
    const deadline = str(form, "deadline", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < new Date().toISOString().slice(0, 10)) throw new FormError("deadline");
    const mode = oneOf(form, "apply_mode", { external: 1, native: 1 }, "external");
    const r = db()
      .prepare(
        `INSERT INTO opportunities (title_en, title_ar, org_name, category, city, stage, deadline, apply_url,
         description_en, description_ar, status, submitted_by, submitter_email, created_at, apply_mode)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      )
      .run(
        str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, str(form, "org_name", 120),
        oneOf(form, "category", OPPORTUNITY_CATEGORIES), oneOf(form, "city", CITIES), oneOf(form, "stage", { ...STAGES, any: 1 }, "any"),
        deadline, mode === "native" ? "" : safeUrl(str(form, "apply_url", 300)), str(form, "description_en", 2000),
        str(form, "description_ar", 2000, false) || null, user?.id ?? null, user ? user.email : emailOf(form, "contact_email"), nowIso(), mode,
      );
    audit(user?.id ?? null, "opportunity.submit", "opportunity", Number(r.lastInsertRowid));
  });
  back(path, { sent: "1" });
}

export async function submitPartnerOpportunityAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account/partner`;
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("partner-opportunity", 5);
    const partnerId = Number(form.get("partner_id"));
    const partner = db().prepare(
      "SELECT p.id, p.name_en FROM partners p JOIN partner_members pm ON pm.partner_id = p.id WHERE p.id = ? AND pm.user_id = ?"
    ).get(partnerId, user.id) as { id: number; name_en: string } | undefined;
    if (!partner || !user.roles.includes("partner")) throw new FormError("missing");
    const deadline = str(form, "deadline", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < new Date().toISOString().slice(0, 10)) throw new FormError("deadline");
    const r = db().prepare(
      `INSERT INTO opportunities (title_en, title_ar, org_name, category, city, stage, deadline, apply_url,
       description_en, description_ar, status, submitted_by, submitter_email, created_at, apply_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, 'external')`
    ).run(
      str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, partner.name_en,
      oneOf(form, "category", OPPORTUNITY_CATEGORIES), oneOf(form, "city", CITIES),
      oneOf(form, "stage", { ...STAGES, any: 1 }, "any"), deadline,
      safeUrl(str(form, "apply_url", 300)), str(form, "description_en", 2000),
      str(form, "description_ar", 2000, false) || null, user.id, user.email, nowIso(),
    );
    const opportunityId = Number(r.lastInsertRowid);
    db().prepare("INSERT INTO partner_opportunities (partner_id, opportunity_id, created_at) VALUES (?, ?, ?)").run(partnerId, opportunityId, nowIso());
    audit(user.id, "partner.opportunity.submit", "opportunity", opportunityId, String(partnerId));
  });
  back(path, { sent: "1" });
}

export async function managePartnerMemberAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const partnerId = Number(form.get("partner_id"));
  const userId = Number(form.get("user_id"));
  const op = String(form.get("op"));
  const base = `/${lang}/admin/partners?edit=${partnerId}`;
  const partner = db().prepare("SELECT id FROM partners WHERE id = ?").get(partnerId);
  const member = db().prepare("SELECT id, email_verified_at FROM users WHERE id = ?").get(userId) as { id: number; email_verified_at: string | null } | undefined;
  if (!partner || !member || !["add", "remove"].includes(op)) back(base, { error: "missing" });
  if (op === "add") {
    if (!member.email_verified_at) back(base, { error: "unverified" });
    db().prepare("INSERT OR IGNORE INTO partner_members (partner_id, user_id, created_by, created_at) VALUES (?, ?, ?, ?)").run(partnerId, userId, admin.id, nowIso());
    db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'partner')").run(userId);
  } else {
    db().prepare("DELETE FROM partner_members WHERE partner_id = ? AND user_id = ?").run(partnerId, userId);
    const stillAssigned = db().prepare("SELECT 1 FROM partner_members WHERE user_id = ? LIMIT 1").get(userId);
    if (!stillAssigned) db().prepare("DELETE FROM user_roles WHERE user_id = ? AND role = 'partner'").run(userId);
  }
  audit(admin.id, `partner.member.${op}`, "partner", partnerId, String(userId));
  revalidatePath(`/${lang}/account/partner`);
  back(base, { saved: "1" });
}

export async function partnerInquiryAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/partners`;
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("partner", 5);
    db()
      .prepare("INSERT INTO partner_inquiries (org_name, contact_name, email, phone, kind, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(
        str(form, "org_name", 120), str(form, "contact_name", 120), emailOf(form), str(form, "phone", 40, false) || null,
        oneOf(form, "kind", INQUIRY_KINDS), str(form, "message", 2000), nowIso(),
      );
  });
  back(path, { sent: "1" });
}

// ---------- admin ----------

export async function verifyStartupAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const decision = form.get("decision") === "approve" ? "verified" : "rejected";
  const note = str(form, "note", 300, false) || null;
  db()
    .prepare("UPDATE startups SET verification = ?, verification_note = ?, verified_at = ? WHERE id = ?")
    .run(decision, note, decision === "verified" ? nowIso() : null, id);
  audit(admin.id, `startup.${decision}`, "startup", id, note ?? undefined);
  const st = getStartupById(id);
  const owner = st?.owner_id ? userContact(st.owner_id) : undefined;
  if (st && owner) await sendMail(owner.email, templates.verified(owner.lang, { startup: st.name_en, slug: st.slug, ok: decision === "verified", note }), "verification");
  revalidatePath(`/${lang}/admin`);
  back(`/${lang}/admin/verification`, { saved: "1" });
}

export async function toggleFeatureAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id"));
  db().prepare("UPDATE startups SET featured = 1 - featured WHERE id = ? AND verification = 'verified'").run(id);
  audit(admin.id, "startup.toggle_feature", "startup", id);
  back(`/${lang}/admin/verification`, { saved: "1" });
}

export async function moderateOpportunityAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { published: 1, rejected: 1, archived: 1 });
  const before = db().prepare("SELECT status, title_en, submitter_email FROM opportunities WHERE id = ?").get(id) as
    { status: string; title_en: string; submitter_email: string | null } | undefined;
  db().prepare("UPDATE opportunities SET status = ? WHERE id = ?").run(status, id);
  audit(admin.id, `opportunity.${status}`, "opportunity", id);
  if (before?.status === "pending" && before.submitter_email && status !== "archived") {
    await sendMail(before.submitter_email, templates.oppDecided(lang, { title: before.title_en, published: status === "published" }), "opportunity");
  }
  back(`/${lang}/admin/opportunities`, { saved: "1" });
}

/** Admins manage every event; organisers only the events they created. Not exported: internal helper. */
async function requireEventStaff(lang: Locale, eventId: number) {
  const staff = await requireRole(lang, "admin", "organizer");
  if (!hasRole(staff, "admin")) {
    const ev = db().prepare("SELECT organizer_id FROM events WHERE id = ?").get(eventId) as { organizer_id: number | null } | undefined;
    if (ev?.organizer_id !== staff.id) redirect(`/${lang}/admin/events`);
  }
  return staff;
}

export async function checkInAction(form: FormData) {
  const lang = langOf(form);
  const eventId = Number(form.get("event_id"));
  const staff = await requireEventStaff(lang, eventId);
  const code = String(form.get("code") ?? "").trim().toUpperCase();
  const path = `/${lang}/admin/events/${eventId}`;
  const reg = db().prepare("SELECT id, checked_in_at FROM event_registrations WHERE event_id = ? AND ticket_code = ?").get(eventId, code) as
    | { id: number; checked_in_at: string | null } | undefined;
  if (!reg) back(path, { checkin: "missing" });
  if (reg.checked_in_at) back(path, { checkin: "dup" });
  db().prepare("UPDATE event_registrations SET checked_in_at = ? WHERE id = ?").run(nowIso(), reg.id);
  audit(staff.id, "event.check_in", "registration", reg.id);
  back(path, { checkin: "ok" });
}

export async function createEventAction(form: FormData) {
  const lang = langOf(form);
  const staff = await requireRole(lang, "admin", "organizer");
  const path = `/${lang}/admin/events`;
  await guarded(form, path, () => {
    const startsAt = str(form, "starts_at", 16);
    const endsAt = str(form, "ends_at", 16);
    if (endsAt <= startsAt) throw new FormError("dates");
    const titleEn = str(form, "title_en", 140);
    const base = titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "event";
    let slug = base;
    let i = 2;
    while (db().prepare("SELECT 1 FROM events WHERE slug = ?").get(slug)) slug = `${base}-${i++}`;
    const r = db()
      .prepare(
        `INSERT INTO events (slug, title_en, title_ar, summary_en, summary_ar, type, format, city, venue, starts_at, ends_at,
         capacity, status, organizer_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slug, titleEn, str(form, "title_ar", 140, false) || null, str(form, "summary_en", 600),
        str(form, "summary_ar", 600, false) || null, oneOf(form, "type", EVENT_TYPES), oneOf(form, "format", EVENT_FORMATS),
        oneOf(form, "city", CITIES), str(form, "venue", 160), `${startsAt}:00`, `${endsAt}:00`,
        // Organisers' events wait for an admin (plan §4.11 moderation queue); admins publish directly.
        Math.max(1, Math.min(5000, Number(form.get("capacity")) || 50)), hasRole(staff, "admin") ? "published" : "pending", staff.id, nowIso(),
      );
    audit(staff.id, "event.create", "event", Number(r.lastInsertRowid));
  });
  back(path, { saved: "1" });
}

export async function updateInquiryAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { new: 1, in_review: 1, introduced: 1, closed: 1 });
  db().prepare("UPDATE partner_inquiries SET status = ? WHERE id = ?").run(status, id);
  audit(admin.id, "inquiry.status", "partner_inquiry", id, status);
  back(`/${lang}/admin/inquiries`, { saved: "1" });
}

export async function setRoleAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const userId = Number(form.get("user_id"));
  const role = oneOf(form, "role", ROLES);
  const op = form.get("op") === "remove" ? "remove" : "add";
  if (op === "remove" && role === "admin" && userId === admin.id) back(`/${lang}/admin/users`, { error: "self" });
  if (op === "add") db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, ?)").run(userId, role);
  else db().prepare("DELETE FROM user_roles WHERE user_id = ? AND role = ?").run(userId, role);
  audit(admin.id, `role.${op}`, "user", userId, role);
  back(`/${lang}/admin/users`, { saved: "1" });
}

export async function deleteSampleDataAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  if (String(form.get("confirm")) !== "DELETE SAMPLES") back(`/${lang}/admin`, { error: "confirm" });
  tx(() => {
    db().prepare("DELETE FROM opportunities WHERE is_sample = 1").run();
    db().prepare("DELETE FROM events WHERE is_sample = 1").run();
    db().prepare("DELETE FROM startups WHERE is_sample = 1").run();
    db().prepare("DELETE FROM partner_inquiries WHERE email LIKE '%@example.com'").run();
    db().prepare("DELETE FROM users WHERE email LIKE 'sample.%@mixlat.local'").run();
  });
  audit(admin.id, "system.delete_samples", "system", null);
  revalidatePath(`/${lang}`, "layout");
  back(`/${lang}/admin`, { saved: "1" });
}

// ---------- contact ----------

export async function contactAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/about`;
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("contact", 5);
    db()
      .prepare("INSERT INTO contact_messages (name, email, topic, message, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(str(form, "name", 120), emailOf(form), oneOf(form, "topic", CONTACT_TOPICS, "general"), str(form, "message", 3000), nowIso());
  });
  redirect(`${path}?sent=1#contact`);
}

export async function contactStatusAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const status = form.get("status") === "closed" ? "closed" : "new";
  db().prepare("UPDATE contact_messages SET status = ? WHERE id = ?").run(status, id);
  audit(admin.id, `contact.${status}`, "contact_message", id);
  back(`/${lang}/admin/inquiries`, { saved: "1" });
}

// ---------- mentorship (plan §4.7) ----------

const MAX_OPEN_MENTOR_REQUESTS = 2;

/** A signed-in founder asks a mentor for a session. Stored for the team to route; max 2 open at once. */
export async function requestMentorshipAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/programs`;
  const user = await requireUser(lang);
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("mentorship", 6, 24 * 3600_000);
    const mentorId = String(form.get("mentor_id") ?? "");
    if (!MENTOR_IDS.has(mentorId)) throw new FormError("missing");
    const topic = str(form, "topic", 1000);
    const startupName = str(form, "startup_name", 120, false) || null;
    const open = db()
      .prepare("SELECT mentor_id FROM mentorship_requests WHERE user_id = ? AND status = 'open'")
      .all(user.id) as { mentor_id: string }[];
    if (open.some((r) => r.mentor_id === mentorId)) throw new FormError("mentor_dup");
    if (open.length >= MAX_OPEN_MENTOR_REQUESTS) throw new FormError("mentor_cap");
    const { lastInsertRowid } = db()
      .prepare("INSERT INTO mentorship_requests (user_id, mentor_id, startup_name, topic, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(user.id, mentorId, startupName, topic, nowIso());
    audit(user.id, "mentorship.request", "mentorship_request", Number(lastInsertRowid), mentorId);
  });
  back(path, { requested: "1" });
}

/** Admin closes a request (frees one of the founder's two slots) or reopens it. */
export async function mentorshipStatusAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const status = form.get("status") === "closed" ? "closed" : "open";
  db().prepare("UPDATE mentorship_requests SET status = ? WHERE id = ?").run(status, id);
  audit(admin.id, `mentorship.${status}`, "mentorship_request", id);
  back(`/${lang}/admin/inquiries`, { saved: "1" });
}

// ---------- sessions & password reset ----------

/** Short-lived, httpOnly cookie that carries a freshly made one-time link to the next page view. */
async function flashLink(name: string, value: string, path: string) {
  (await cookies()).set(name, value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path, maxAge: 300 });
}

export async function signOutOthersAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const current = await currentSessionHash();
  db().prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(user.id, current ?? "");
  audit(user.id, "session.revoke_others", "user", user.id);
  back(`/${lang}/account`, { signedout: "1" });
}

export async function createResetLinkAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const userId = Number(form.get("user_id"));
  if (!db().prepare("SELECT 1 FROM users WHERE id = ?").get(userId)) back(`/${lang}/admin/users`, { error: "missing" });
  const { token, hash } = newLinkSecret();
  db().prepare("DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL").run(userId); // one live link per member
  db()
    .prepare("INSERT INTO password_resets (token_hash, user_id, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(hash, userId, admin.id, new Date(Date.now() + 86400_000).toISOString(), nowIso());
  audit(admin.id, "password.reset_link", "user", userId);
  await flashLink("mixlat_link", `${userId}:/${lang}/reset/${token}`, `/${lang}/admin/users`);
  back(`/${lang}/admin/users`, { link: String(userId) });
}

export async function resetPasswordAction(form: FormData) {
  const lang = langOf(form);
  const token = String(form.get("token") ?? "");
  const path = `/${lang}/reset/${token}`;
  let userId = 0;
  await guarded(form, path, async () => {
    await rateLimit("reset", 10);
    const row = db()
      .prepare("SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
      .get(hashSecret(token), nowIso()) as { user_id: number } | undefined;
    if (!row) throw new FormError("link");
    const password = str(form, "password", 200);
    if (password.length < 10) throw new FormError("weak");
    userId = row.user_id;
    tx(() => {
      db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), userId);
      db().prepare("UPDATE password_resets SET used_at = ? WHERE token_hash = ?").run(nowIso(), hashSecret(token));
      db().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId); // sign out everywhere
    });
    markEmailVerified(userId);
  });
  audit(userId, "password.reset", "user", userId);
  const who = userContact(userId);
  if (who) await sendMail(who.email, templates.passwordChanged(who.lang), "password_changed");
  redirect(`/${lang}/login?reset=1`);
}

// ---------- startup team ----------

async function requireStartupOwner(lang: Locale, startupId: number) {
  const user = await requireUser(lang);
  const s = getStartupById(startupId);
  if (!s || (s.owner_id !== user.id && !hasRole(user, "admin"))) back(`/${lang}/account`, { error: "forbidden" });
  return { user, s };
}

export async function publishStartupUpdateAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const path = `/${lang}/account/startups/${startupId}`;
  const { user, s } = await requireStartupOwner(lang, startupId);
  await guarded(form, path, () => {
    const body = str(form, "body", 1000);
    db().prepare("INSERT INTO startup_updates (startup_id, body, created_at) VALUES (?, ?, ?)").run(startupId, body, nowIso());
  });
  audit(user.id, "startup.update.publish", "startup", startupId);
  if (s) revalidatePath(`/${lang}/startups/${s.slug}`);
  revalidatePath(`/${lang}/account/founder`);
  back(path, { update: "published" });
}

export async function deleteStartupUpdateAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const updateId = Number(form.get("update_id"));
  const path = `/${lang}/account/startups/${startupId}`;
  const { user, s } = await requireStartupOwner(lang, startupId);
  const result = db().prepare("DELETE FROM startup_updates WHERE id = ? AND startup_id = ?").run(updateId, startupId);
  if (Number(result.changes) > 0) audit(user.id, "startup.update.delete", "startup", startupId, String(updateId));
  if (s) revalidatePath(`/${lang}/startups/${s.slug}`);
  revalidatePath(`/${lang}/account/founder`);
  back(path, { update: "deleted" });
}

export async function revokeInviteAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const tokenHash = str(form, "token_hash", 128);
  const path = `/${lang}/account/startups/${startupId}`;
  const { user, s } = await requireStartupOwner(lang, startupId);
  const result = db().prepare("DELETE FROM startup_invites WHERE token_hash = ? AND startup_id = ? AND used_at IS NULL").run(tokenHash, startupId);
  if (Number(result.changes) > 0) audit(user.id, "team.invite.revoke", "startup", startupId);
  if (s) revalidatePath(`/${lang}/startups/${s.slug}`);
  back(path, { team: "1" });
}

export async function createInviteAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const path = `/${lang}/account/startups/${startupId}`;
  const { user } = await requireStartupOwner(lang, startupId);
  let token = "";
  await guarded(form, path, () => {
    const title = str(form, "title", 80);
    const secret = newLinkSecret();
    token = secret.token;
    db()
      .prepare("INSERT INTO startup_invites (token_hash, startup_id, title, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(secret.hash, startupId, title, user.id, new Date(Date.now() + 7 * 86400_000).toISOString(), nowIso());
  });
  audit(user.id, "team.invite", "startup", startupId);
  await flashLink("mixlat_link", `${startupId}:/${lang}/invite/${token}`, path);
  back(path, { invited: "1" });
}

export async function acceptInviteAction(form: FormData) {
  const lang = langOf(form);
  const token = String(form.get("token") ?? "");
  const user = await requireUser(lang);
  const row = db()
    .prepare("SELECT startup_id, title FROM startup_invites WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashSecret(token), nowIso()) as { startup_id: number; title: string } | undefined;
  if (!row) back(`/${lang}/invite/${token}`, { error: "link" });
  const s = getStartupById(row.startup_id);
  const exists = db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ?").get(row.startup_id, user.id);
  if (!exists) {
    tx(() => {
      db().prepare("INSERT INTO startup_members (startup_id, user_id, title) VALUES (?, ?, ?)").run(row.startup_id, user.id, row.title);
      db().prepare("UPDATE startup_invites SET used_by = ?, used_at = ? WHERE token_hash = ?").run(user.id, nowIso(), hashSecret(token));
    });
    audit(user.id, "team.join", "startup", row.startup_id);
  }
  revalidatePath(`/${lang}/startups/${s?.slug}`);
  back(`/${lang}/startups/${s?.slug}`, { joined: exists ? "already" : "1" });
}

export async function removeMemberAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const memberId = Number(form.get("user_id"));
  const { user, s } = await requireStartupOwner(lang, startupId);
  if (memberId !== s?.owner_id) {
    db().prepare("DELETE FROM startup_members WHERE startup_id = ? AND user_id = ?").run(startupId, memberId);
    audit(user.id, "team.remove", "startup", startupId, String(memberId));
  }
  back(`/${lang}/account/startups/${startupId}`, { team: "1" });
}


/** Email and preferred language of a member, for notifications. */
function userContact(id: number): { email: string; lang: Locale } | undefined {
  const u = db().prepare("SELECT email, locale FROM users WHERE id = ?").get(id) as { email: string; locale: string } | undefined;
  return u ? { email: u.email, lang: isLocale(u.locale) ? u.locale : "en" } : undefined;
}

// ---------- self-service reset & magic links ----------

/** Same answer whether or not the email has an account, so the form cannot be used to discover members. */
export async function requestResetAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/forgot-password`;
  let target: { id: number; locale: string } | undefined;
  let email = "";
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("reset-request", 5);
    email = emailOf(form);
    target = db().prepare("SELECT id, locale FROM users WHERE email = ?").get(email) as { id: number; locale: string } | undefined;
  });
  if (target) {
    const { token, hash } = newLinkSecret();
    db().prepare("DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL").run(target.id);
    db().prepare("INSERT INTO password_resets (token_hash, user_id, created_by, expires_at, created_at) VALUES (?, ?, NULL, ?, ?)")
      .run(hash, target.id, new Date(Date.now() + 3600_000).toISOString(), nowIso());
    const l: Locale = isLocale(target.locale) ? target.locale : lang;
    await sendMail(email, templates.reset(l, `/${l}/reset/${token}`), "password_reset");
    audit(target.id, "password.reset_requested", "user", target.id);
  }
  back(path, { sent: "1" });
}

export async function requestMagicLinkAction(form: FormData) {
  const lang = langOf(form);
  const path = `/${lang}/login`;
  let target: { id: number; locale: string } | undefined;
  let email = "";
  await guarded(form, path, async () => {
    await rateLimit("magic", 5);
    email = emailOf(form);
    target = db().prepare("SELECT id, locale FROM users WHERE email = ?").get(email) as { id: number; locale: string } | undefined;
  });
  if (target) {
    const { token, hash } = newLinkSecret();
    db().prepare("INSERT INTO magic_links (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(hash, target.id, new Date(Date.now() + 15 * 60_000).toISOString(), nowIso());
    const next = String(form.get("next") ?? "");
    const l: Locale = isLocale(target.locale) ? target.locale : lang;
    const q = next.startsWith(`/${l}/`) ? `?next=${encodeURIComponent(next)}` : "";
    await sendMail(email, templates.magic(l, `/${l}/auth/magic/${token}${q}`), "magic_link");
  }
  back(path, { magic: "1" });
}

/** The link page asks for a click first, so mail scanners that open links cannot use up the sign-in. */
export async function consumeMagicLinkAction(form: FormData) {
  const lang = langOf(form);
  const token = String(form.get("token") ?? "");
  const row = db()
    .prepare("SELECT user_id FROM magic_links WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashSecret(token), nowIso()) as { user_id: number } | undefined;
  if (!row) back(`/${lang}/auth/magic/${token}`, { error: "link" });
  db().prepare("UPDATE magic_links SET used_at = ? WHERE token_hash = ?").run(nowIso(), hashSecret(token));
  markEmailVerified(row.user_id);
  await createSession(row.user_id);
  audit(row.user_id, "session.magic_link", "user", row.user_id);
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith(`/${lang}/`) ? next : `/${lang}/account`);
}

// ---------- event reminders ----------

export async function sendRemindersAction(form: FormData) {
  const lang = langOf(form);
  const eventId = Number(form.get("event_id"));
  const staff = await requireEventStaff(lang, eventId);
  const n = await sendEventReminders(eventId);
  audit(staff.id, "event.reminders", "event", eventId, String(n));
  back(`/${lang}/admin/events/${eventId}`, { reminded: String(n) });
}

// ---------- announcements (CMS) ----------

export async function saveAnnouncementAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id") ?? 0);
  const path = id ? `/${lang}/admin/announcements?edit=${id}` : `/${lang}/admin/announcements`;
  await guarded(form, path, () => {
    const values = [
      str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, str(form, "body_en", 4000),
      str(form, "body_ar", 4000, false) || null, safeUrl(str(form, "link", 300, false)) || null,
      form.get("show_banner") === "on" ? 1 : 0,
      (db().prepare("SELECT id FROM media WHERE id = ?").get(Number(form.get("image_id")) || 0) as { id: number } | undefined)?.id ?? null,
    ];
    if (id) {
      db().prepare("UPDATE announcements SET title_en = ?, title_ar = ?, body_en = ?, body_ar = ?, link = ?, show_banner = ?, image_id = ? WHERE id = ?").run(...values, id);
      audit(editor.id, "announcement.edit", "announcement", id);
    } else {
      const r = db()
        .prepare(`INSERT INTO announcements (title_en, title_ar, body_en, body_ar, link, show_banner, image_id, status, created_by, created_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`)
        .run(...values, editor.id, nowIso());
      audit(editor.id, "announcement.create", "announcement", Number(r.lastInsertRowid));
    }
  });
  back(`/${lang}/admin/announcements`, { saved: "1" });
}

export async function announcementStatusAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id"));
  const op = String(form.get("op"));
  if (op === "delete") db().prepare("DELETE FROM announcements WHERE id = ?").run(id);
  else if (op === "publish") db().prepare("UPDATE announcements SET status = 'published', published_at = COALESCE(published_at, ?) WHERE id = ?").run(nowIso(), id);
  else db().prepare("UPDATE announcements SET status = 'draft' WHERE id = ?").run(id);
  audit(editor.id, `announcement.${op}`, "announcement", id);
  revalidatePath(`/${lang}`, "layout");
  back(`/${lang}/admin/announcements`, { saved: "1" });
}

// ---------- native opportunity applications ----------

export async function applyToOpportunityAction(form: FormData) {
  const lang = langOf(form);
  const id = Number(form.get("opportunity_id"));
  const path = `/${lang}/opportunities/${id}/apply`;
  const user = await getCurrentUser();
  const o = db()
    .prepare("SELECT id, title_en, submitter_email FROM opportunities WHERE id = ? AND status = 'published' AND apply_mode = 'native' AND deadline >= date('now')")
    .get(id) as { id: number; title_en: string; submitter_email: string | null } | undefined;
  if (!o) redirect(`/${lang}/opportunities`);
  let name = "";
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("apply", 10);
    name = str(form, "name", 120);
    const email = emailOf(form);
    if (db().prepare("SELECT 1 FROM opportunity_applications WHERE opportunity_id = ? AND email = ?").get(id, email)) throw new FormError("applied");
    db()
      .prepare("INSERT INTO opportunity_applications (opportunity_id, user_id, name, email, phone, link, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, user?.id ?? null, name, email, str(form, "phone", 40, false) || null, safeUrl(str(form, "link", 300, false)) || null, str(form, "message", 3000), nowIso());
  });
  audit(user?.id ?? null, "opportunity.apply", "opportunity", id);
  if (o.submitter_email) await sendMail(o.submitter_email, templates.application(lang, { title: o.title_en, name }), "application");
  back(path, { sent: "1" });
}

export async function applicationStatusAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { new: 1, reviewed: 1, shortlisted: 1, declined: 1 });
  const row = db()
    .prepare("SELECT o.submitted_by FROM opportunity_applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE a.id = ?")
    .get(id) as { submitted_by: number | null } | undefined;
  if (row && (row.submitted_by === user.id || hasRole(user, "admin"))) {
    db().prepare("UPDATE opportunity_applications SET status = ? WHERE id = ?").run(status, id);
    audit(user.id, `application.${status}`, "application", id);
  }
  back(String(form.get("back") ?? `/${lang}/account`).startsWith(`/${lang}/`) ? String(form.get("back")) : `/${lang}/account`, { saved: "1" });
}

// ---------- partner directory ----------

const partnerSlug = (s: string, fallback: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 48) || fallback;

export async function savePartnerAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id") ?? 0);
  const base = `/${lang}/admin/partners`;
  const path = id ? `${base}?edit=${id}` : base;
  let savedId = id;
  await guarded(form, path, () => {
    const nameEn = str(form, "name_en", 120);
    const consent = form.get("logo_consent") === "on";
    const consentRef = str(form, "consent_ref", 300, false) || null;
    if (consent && !consentRef) throw new FormError("logo_consent");
    const values = [
      nameEn, str(form, "name_ar", 120, false) || null, oneOf(form, "kind", PARTNER_KINDS),
      safeUrl(str(form, "website", 300, false)) || null, str(form, "description_en", 1500),
      str(form, "description_ar", 1500, false) || null, Math.max(0, Math.min(999, Number(form.get("sort")) || 100)),
      consent ? 1 : 0, consentRef,
    ];
    if (id) {
      const before = db().prepare("SELECT logo_consent, consent_at FROM partners WHERE id = ?").get(id) as { logo_consent: number; consent_at: string | null } | undefined;
      if (!before) throw new FormError("missing");
      db().prepare(`UPDATE partners SET name_en = ?, name_ar = ?, kind = ?, website = ?, description_en = ?, description_ar = ?, sort = ?,
                    logo_consent = ?, consent_ref = ?, consent_at = ? WHERE id = ?`)
        .run(...values, consent ? before.consent_at ?? nowIso() : null, id);
      // Withdrawn consent takes the partner off the public site straight away.
      if (!consent) db().prepare("UPDATE partners SET status = 'draft' WHERE id = ?").run(id);
      audit(admin.id, "partner.edit", "partner", id, consent ? "consent" : "no-consent");
    } else {
      let slug = partnerSlug(nameEn, "partner");
      for (let i = 2; db().prepare("SELECT 1 FROM partners WHERE slug = ?").get(slug); i++) slug = `${partnerSlug(nameEn, "partner")}-${i}`;
      const r = db()
        .prepare(`INSERT INTO partners (name_en, name_ar, kind, website, description_en, description_ar, sort, logo_consent, consent_ref, consent_at, slug, created_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(...values, consent ? nowIso() : null, slug, nowIso());
      savedId = Number(r.lastInsertRowid);
      audit(admin.id, "partner.create", "partner", savedId);
    }
  });
  // After creating, stay on the partner so the logo can be added next.
  back(`${base}?edit=${savedId}`, { saved: "1" });
}

export async function partnerStatusAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const op = String(form.get("op"));
  const base = `/${lang}/admin/partners`;
  const p = db().prepare("SELECT logo, logo_consent FROM partners WHERE id = ?").get(id) as { logo: string | null; logo_consent: number } | undefined;
  if (!p) back(base, {});
  if (op === "publish") {
    if (!p.logo_consent) back(base, { error: "logo_consent" });
    db().prepare("UPDATE partners SET status = 'published' WHERE id = ?").run(id);
  } else if (op === "delete") {
    await deleteFile(p.logo);
    db().prepare("DELETE FROM partners WHERE id = ?").run(id);
  } else {
    db().prepare("UPDATE partners SET status = 'draft' WHERE id = ?").run(id);
  }
  audit(admin.id, `partner.${op}`, "partner", id);
  back(base, { saved: "1" });
}

// ---------- partner ↔ startup introductions (double opt-in, plan §4.5) ----------

export async function proposePartnerIntroAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const inquiryId = Number(form.get("inquiry_id"));
  const startupId = Number(form.get("startup_id"));
  const note = str(form, "note", 1000, false) || null;
  const inquiry = db().prepare("SELECT org_name FROM partner_inquiries WHERE id = ?").get(inquiryId) as { org_name: string } | undefined;
  const s = getStartupById(startupId);
  if (!inquiry || !s?.owner_id) back(`/${lang}/admin/inquiries`, { error: "missing" });
  const r = db()
    .prepare("INSERT OR IGNORE INTO partner_intros (inquiry_id, startup_id, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(inquiryId, startupId, note, admin.id, nowIso());
  if (r.changes) {
    db().prepare("UPDATE partner_inquiries SET status = 'in_review' WHERE id = ? AND status = 'new'").run(inquiryId);
    audit(admin.id, "partner_intro.propose", "partner_inquiry", inquiryId, String(startupId));
    const owner = userContact(s.owner_id);
    if (owner) await sendMail(owner.email, templates.partnerIntro(owner.lang, { org: inquiry.org_name, startup: s.name_en, note }), "partner_intro");
  }
  back(`/${lang}/admin/inquiries`, { intro: "1" });
}

export async function decidePartnerIntroAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const accept = form.get("decision") === "accept";
  const row = db()
    .prepare(`SELECT pi.id, pi.status, s.owner_id, s.name_en AS startup, q.org_name, q.contact_name, q.email, q.phone
              FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id WHERE pi.id = ?`)
    .get(id) as { id: number; status: string; owner_id: number; startup: string; org_name: string; contact_name: string; email: string; phone: string | null } | undefined;
  if (!row || row.owner_id !== user.id || row.status !== "proposed") back(`/${lang}/account`, {});
  db().prepare("UPDATE partner_intros SET status = ?, decided_at = ? WHERE id = ?").run(accept ? "accepted" : "declined", nowIso(), id);
  audit(user.id, `partner_intro.${accept ? "accept" : "decline"}`, "partner_intro", id);
  if (accept) {
    // Both sides opted in (the partner by enquiring, the founder now): exchange contacts.
    const founder = `${user.name} <${user.email}>${user.phone ? ` · ${user.phone}` : ""}`;
    const partner = `${row.contact_name}, ${row.org_name} <${row.email}>${row.phone ? ` · ${row.phone}` : ""}`;
    await sendMail(row.email, templates.partnerIntroAccepted("en", { other: row.startup, contact: founder }), "partner_intro_accepted");
    const me = userContact(user.id);
    await sendMail(user.email, templates.partnerIntroAccepted(me?.lang ?? lang, { other: row.org_name, contact: partner }), "partner_intro_accepted");
  }
  back(`/${lang}/account`, { saved: "1" });
}

export async function partnerIntroStatusAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { introduced: 1, closed: 1 });
  db().prepare("UPDATE partner_intros SET status = ? WHERE id = ? AND status IN ('accepted', 'introduced', 'declined', 'proposed')").run(status, id);
  audit(admin.id, `partner_intro.${status}`, "partner_intro", id);
  back(`/${lang}/admin/inquiries`, { saved: "1" });
}

// ---------- founder verification ----------

export async function requestFounderVerificationAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account`;
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("founder-verify", 5);
    const owns = db().prepare("SELECT 1 FROM startups WHERE owner_id = ?").get(user.id);
    if (!owns && !hasRole(user, "founder")) throw new FormError("missing");
    db().prepare("UPDATE users SET founder_verification = 'pending', founder_evidence = ?, founder_note = NULL WHERE id = ?")
      .run(str(form, "evidence", 600), user.id);
  });
  audit(user.id, "founder.request_verification", "user", user.id);
  back(`${path}#founder`, { saved: "1" });
}

export async function decideFounderAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("user_id"));
  const verified = form.get("decision") === "verify";
  const note = str(form, "note", 500, false) || null;
  db().prepare("UPDATE users SET founder_verification = ?, founder_note = ? WHERE id = ? AND founder_verification = 'pending'")
    .run(verified ? "verified" : "rejected", note, id);
  audit(admin.id, `founder.${verified ? "verify" : "reject"}`, "user", id);
  const who = userContact(id);
  if (who) await sendMail(who.email, templates.founderVerified(who.lang, { verified, note }), "founder_verification");
  back(`/${lang}/admin/verification`, { saved: "1" });
}

// ---------- event approval ----------

export async function reviewEventAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("event_id"));
  const approved = form.get("decision") === "approve";
  const note = str(form, "note", 500, false) || null;
  const ev = db().prepare("SELECT title_en, slug, organizer_id FROM events WHERE id = ? AND status = 'pending'").get(id) as { title_en: string; slug: string; organizer_id: number | null } | undefined;
  if (ev) {
    db().prepare("UPDATE events SET status = ?, review_note = ? WHERE id = ?").run(approved ? "published" : "rejected", note, id);
    audit(admin.id, `event.${approved ? "approve" : "reject"}`, "event", id);
    const who = ev.organizer_id ? userContact(ev.organizer_id) : undefined;
    if (who && ev.organizer_id !== admin.id) await sendMail(who.email, templates.eventReviewed(who.lang, { title: ev.title_en, approved, note, slug: ev.slug }), "event_review");
  }
  back(`/${lang}/admin/events`, { saved: "1" });
}

// ---------- editable pages & media library (CMS, plan §4.11) ----------

export async function savePageAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const slug = String(form.get("slug"));
  if (!EDITABLE_PAGES.includes(slug)) back(`/${lang}/admin/pages`, {});
  const path = `/${lang}/admin/pages?edit=${slug}`;
  await guarded(form, path, () => {
    db().prepare(`INSERT INTO pages (slug, title_en, title_ar, body_en, body_ar, is_draft, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(slug) DO UPDATE SET title_en = excluded.title_en, title_ar = excluded.title_ar, body_en = excluded.body_en,
                  body_ar = excluded.body_ar, is_draft = excluded.is_draft, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .run(slug, str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, str(form, "body_en", 20000),
        str(form, "body_ar", 20000, false) || null, form.get("is_draft") === "on" ? 1 : 0, editor.id, nowIso());
  });
  audit(editor.id, "page.edit", "page", null, slug);
  back(`/${lang}/admin/pages`, { saved: slug });
}

export async function resetPageAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const slug = String(form.get("slug"));
  db().prepare("DELETE FROM pages WHERE slug = ?").run(slug);
  audit(editor.id, "page.reset", "page", null, slug);
  back(`/${lang}/admin/pages`, { saved: slug });
}

export async function deleteMediaAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id"));
  const m = db().prepare("SELECT file FROM media WHERE id = ?").get(id) as { file: string } | undefined;
  if (m) {
    await deleteFile(m.file);
    db().prepare("UPDATE announcements SET image_id = NULL WHERE image_id = ?").run(id);
    db().prepare("DELETE FROM media WHERE id = ?").run(id);
    audit(editor.id, "media.delete", "media", id);
  }
  back(`/${lang}/admin/media`, { saved: "1" });
}

// ---------- email confirmation ----------

export async function resendVerificationAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account`;
  if (user.email_verified_at) back(path, {});
  await guarded(form, path, async () => {
    await rateLimit("verify", 3, 3600_000);
  });
  await sendVerification(user.id, user.email, isLocale(user.locale) ? user.locale : lang);
  back(path, { verify: "sent" });
}

/** The confirm page asks for a click first, so mail scanners that open links do not confirm on their own. */
export async function confirmEmailAction(form: FormData) {
  const lang = langOf(form);
  const token = String(form.get("token") ?? "");
  const row = db()
    .prepare("SELECT v.user_id FROM email_verifications v JOIN users u ON u.id = v.user_id WHERE v.token_hash = ? AND v.used_at IS NULL AND v.expires_at > ? AND v.email = u.email")
    .get(hashSecret(token), nowIso()) as { user_id: number } | undefined;
  if (!row) back(`/${lang}/auth/verify/${token}`, { error: "link" });
  db().prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL").run(nowIso(), row.user_id);
  markEmailVerified(row.user_id);
  audit(row.user_id, "user.email_verified", "user", row.user_id);
  const me = await getCurrentUser();
  redirect(me?.id === row.user_id ? `/${lang}/account?verified=1` : `/${lang}/login?verified=1`);
}
