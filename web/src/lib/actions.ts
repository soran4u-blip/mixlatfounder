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
import { formatDate, isLocale, statusLabel, type Locale } from "./i18n";
import { canManageStartup, canViewDeck, getStartupById, notifyUser, startupManagerIds } from "./data";
import { saveDraft } from "./drafts";
import { sendMail, templates } from "./mail";
import { baghdadNow, hoursUntil, MANUAL_REMINDER_HOURS, sendEventReminders } from "./reminders";
import { deleteFile } from "./uploads";
import { EDITABLE_PAGES } from "./legal-docs";
import { READINESS_ITEM_IDS } from "./programs";
import {
  BUSINESS_MODELS, CITIES, CONTACT_TOPICS, EVENT_FORMATS, EVENT_TYPES, INQUIRY_KINDS, OPPORTUNITY_CATEGORIES, ROLES, SECTORS,
  SELF_SERVICE_ROLES, STAGES, RAISE_ROUNDS, RAISE_INSTRUMENTS, TEAM_SIZES, PARTNER_KINDS, INVESTOR_KINDS, MENTOR_EXPERTISE, COHORT_APP_STATUSES } from "./taxonomy";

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
/**
 * The visitor's IP for rate limiting. Forwarding headers are written by whoever sends the request, so they are
 * only trusted when MIXLAT_TRUSTED_PROXY_HOPS says how many of our own proxies sit in front of the app: each proxy
 * appends the address it saw, so the client is that many entries from the end. Without it, headers are ignored.
 */
function clientIp(h: Headers): string {
  const hops = Number(process.env.MIXLAT_TRUSTED_PROXY_HOPS ?? 0);
  if (!Number.isInteger(hops) || hops < 1) return "direct";
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  return chain[chain.length - hops] ?? "unknown";
}

/**
 * Simple in-memory rate limit for public forms (plan §7.1). Replace with a shared store in production.
 * Signed-in people are limited per account, so they don't share one allowance with everyone on the same network.
 */
async function rateLimit(bucket: string, limit = 8, windowMs = 10 * 60_000) {
  const user = await getCurrentUser();
  const who = user ? `user:${user.id}` : `ip:${clientIp(await headers())}`;
  const key = `${bucket}:${who}`;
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

const AR_LATIN: Record<string, string> = {
  ا: "a", أ: "a", إ: "i", آ: "a", ء: "", ؤ: "u", ئ: "i", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh", د: "d", ذ: "dh",
  ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m",
  ن: "n", ه: "h", ة: "a", و: "w", ي: "y", ى: "a", پ: "p", چ: "ch", ڤ: "v", گ: "g", ک: "k", ی: "y", ڕ: "r", ڵ: "l", ۆ: "o", ێ: "e",
};

/** A readable web address from a name. Arabic/Kurdish letters are spelled out in Latin letters, so Arabic-only names work too. */
function latinSlug(name: string, fallback: string) {
  const latin = [...name].map((c) => AR_LATIN[c] ?? c).join("");
  return latin.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || fallback;
}

function slugify(name: string) {
  const base = latinSlug(name, "startup");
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
    const row = db().prepare("SELECT id, password_hash, disabled_at FROM users WHERE email = ?").get(email) as
      | { id: number; password_hash: string; disabled_at: string | null } | undefined;
    if (!row || !verifyPassword(password, row.password_hash)) throw new FormError("invalid");
    if (row.disabled_at) throw new FormError("disabled");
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
      .prepare("UPDATE users SET name = ?, headline = ?, bio = ?, phone = ?, city = ?, visibility = ?, skills = ?, cv_url = ?, open_to_work = ? WHERE id = ?")
      .run(
        str(form, "name", 120),
        str(form, "headline", 160, false) || null,
        str(form, "bio", 1000, false) || null,
        str(form, "phone", 40, false) || null,
        oneOf(form, "city", CITIES, "") || null,
        oneOf(form, "visibility", { public: 1, members: 1, private: 1 }),
        // Comma-separated, tidied: "React,  sales ,," -> "React, sales" (at most 12).
        str(form, "skills", 300, false).split(/[,،]/).map((x) => x.trim()).filter(Boolean).slice(0, 12).join(", ") || null,
        safeUrl(str(form, "cv_url", 300, false)) || null,
        form.get("open_to_work") === "on" ? 1 : 0,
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
  const owned = db().prepare("SELECT id, logo, deck_file FROM startups WHERE owner_id = ?").all(user.id) as
    { id: number; logo: string | null; deck_file: string | null }[];
  const filesToRemove: (string | null)[] = [];
  tx(() => {
    // A startup must never be left public without anyone able to manage it: hand it to the longest-standing
    // remaining team member, or delete it (with its updates, roles and requests) if the person was its only member.
    for (const s of owned) {
      const heir = db()
        .prepare("SELECT user_id FROM startup_members WHERE startup_id = ? AND user_id != ? ORDER BY rowid LIMIT 1")
        .get(s.id, user.id) as { user_id: number } | undefined;
      if (heir) {
        db().prepare("UPDATE startups SET owner_id = ? WHERE id = ?").run(heir.user_id, s.id);
        audit(null, "startup.owner_transfer", "startup", s.id, `account deleted; new owner ${heir.user_id}`);
      } else {
        db().prepare("DELETE FROM startups WHERE id = ?").run(s.id);
        filesToRemove.push(s.logo, s.deck_file);
        audit(null, "startup.delete_with_owner", "startup", s.id);
      }
    }
    db().prepare("DELETE FROM event_registrations WHERE user_id = ?").run(user.id);
    // Applications sent while signed in carry the member's details: remove them with the account.
    db().prepare("DELETE FROM opportunity_applications WHERE user_id = ?").run(user.id);
    db().prepare("DELETE FROM mentorship_requests WHERE user_id = ?").run(user.id);
    db().prepare("DELETE FROM users WHERE id = ?").run(user.id);
  });
  audit(null, "user.delete_self", "user", user.id, "Right to erasure");
  for (const key of filesToRemove) await deleteFile(key);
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
  let verificationRequested = false;
  await guarded(form, path, () => {
    if (id) {
      if (!canManageStartup(user, getStartupById(id))) throw new FormError("forbidden");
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
      // Round details are kept only while the startup says it is fundraising.
      raise_round: form.get("fundraising") === "on" && String(form.get("raise_round") ?? "") ? oneOf(form, "raise_round", RAISE_ROUNDS) : null,
      raise_amount_usd: form.get("fundraising") === "on" ? Math.max(0, Math.min(1_000_000_000, Math.round(Number(form.get("raise_amount_usd")) || 0))) || null : null,
      raise_use: form.get("fundraising") === "on" ? str(form, "raise_use", 300, false) || null : null,
      raise_instrument: form.get("fundraising") === "on" && String(form.get("raise_instrument") ?? "") ? oneOf(form, "raise_instrument", RAISE_INSTRUMENTS) : null,
      raise_valuation_usd: form.get("fundraising") === "on" ? Math.max(0, Math.min(100_000_000_000, Math.round(Number(form.get("raise_valuation_usd")) || 0))) || null : null,
      raise_traction: form.get("fundraising") === "on" ? str(form, "raise_traction", 300, false) || null : null,
      raise_close: form.get("fundraising") === "on" && /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("raise_close") ?? "")) ? String(form.get("raise_close")) : null,
    };
    const wantsVerification = form.get("request_verification") === "on";
    if (id) {
      const prev = db().prepare("SELECT verification FROM startups WHERE id = ?").get(id) as { verification: string } | undefined;
      verificationRequested = wantsVerification && (prev?.verification === "self_reported" || prev?.verification === "rejected");
      db()
        .prepare(
          `UPDATE startups SET name_en=?, name_ar=?, tagline_en=?, tagline_ar=?, about_en=?, about_ar=?, sector=?, city=?,
           stage=?, team_size=?, business_model=?, website=?, founded_year=?, registration_no=?, affiliation=?, fundraising_status=?,
           raise_round=?, raise_amount_usd=?, raise_use=?, raise_instrument=?, raise_valuation_usd=?, raise_traction=?, raise_close=?,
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
             raise_round, raise_amount_usd, raise_use, raise_instrument, raise_valuation_usd, raise_traction, raise_close,
             verification, owner_id, created_at, brand_color)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      verificationRequested = wantsVerification;
    }
  });
  if (verificationRequested) {
    const stName = formText(form, "name_en");
    await tellAdmins("startup_verification", { en: `startup verification for ${stName}`, ar: `توثيق شركة ناشئة: ${stName}` }, "/admin/verification");
  }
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
  // Nobody needs an introduction to their own team.
  const onTeam = s.owner_id === user.id || !!db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ?").get(startupId, user.id);
  if (onTeam) back(path, { error: "own_startup" });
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
      await tellStartupTeam(startupId, (l) => templates.introNew(l, { startup: s.name_en, requester: user.name }), "intro_new", (l) => ({
        kind: "intro",
        titleEn: `New intro request for ${s.name_en}`,
        titleAr: `طلب تعارف جديد لـ ${s.name_en}`,
        bodyEn: `${user.name} asked to connect.`,
        bodyAr: `طلب ${user.name} التعارف معك.`,
        href: `/${l}/account#intro-inbox`,
      }));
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
    .prepare("SELECT i.id, i.requester_id, s.id AS startup_id, s.owner_id, s.name_en FROM intro_requests i JOIN startups s ON s.id = i.startup_id WHERE i.id = ?")
    .get(id) as { id: number; requester_id: number; startup_id: number; owner_id: number | null; name_en: string } | undefined;
  if (row && canManageStartup(user, { id: row.startup_id, owner_id: row.owner_id })) {
    const changed = db().prepare("UPDATE intro_requests SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'").run(decision, nowIso(), id).changes;
    audit(user.id, `intro.${decision}`, "intro_request", id);
    const requester = userContact(row.requester_id);
    if (changed && requester) {
      const accepted = decision === "accepted";
      notifyUser(row.requester_id, {
        kind: "intro",
        titleEn: accepted ? `${row.name_en} accepted your introduction` : `Update on your intro to ${row.name_en}`,
        titleAr: accepted ? `قبل ${row.name_en} طلب التعارف` : `تحديث حول طلب التعارف مع ${row.name_en}`,
        href: `/${requester.lang}/account#notifications`,
      });
      await sendMail(requester.email, templates.introDecided(requester.lang, {
        startup: row.name_en, accepted, contact: accepted ? `${user.name} <${user.email}>${user.phone ? ` · ${user.phone}` : ""}` : undefined,
      }), "intro_decided");
      // Double opt-in works both ways: whoever accepted also gets the requester's details, so either side can write first.
      if (accepted) {
        const r = db().prepare("SELECT name, email, phone, headline, visibility FROM users WHERE id = ?").get(row.requester_id) as
          { name: string; email: string; phone: string | null; headline: string | null; visibility: string };
        const me = userContact(user.id);
        const l = me?.lang ?? lang;
        await sendMail(user.email, templates.introContact(l, {
          startup: row.name_en,
          name: r.name,
          contact: `${r.name} <${r.email}>${r.phone ? ` · ${r.phone}` : ""}`,
          headline: r.headline,
          profile: r.visibility === "private" ? null : `/${l}/people/${row.requester_id}`,
        }), "intro_contact");
      }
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
    // Optionally posted for a startup the person runs: it then shows on that startup's profile.
    const startupId = Number(form.get("startup_id") ?? 0);
    const startup = startupId > 0 ? getStartupById(startupId) : undefined;
    if (startupId > 0 && !canManageStartup(user, startup)) throw new FormError("forbidden");
    const org = str(form, "org_name", 120, false) || startup?.name_en || "";
    if (!org) throw new FormError("missing");
    const r = db()
      .prepare(
        `INSERT INTO opportunities (title_en, title_ar, org_name, category, city, stage, deadline, apply_url,
         description_en, description_ar, status, submitted_by, submitter_email, created_at, apply_mode, startup_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
      )
      .run(
        str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, org,
        oneOf(form, "category", OPPORTUNITY_CATEGORIES), oneOf(form, "city", CITIES), oneOf(form, "stage", { ...STAGES, any: 1 }, "any"),
        deadline, mode === "native" ? "" : safeUrl(str(form, "apply_url", 300)), str(form, "description_en", 2000),
        str(form, "description_ar", 2000, false) || null, user?.id ?? null, user ? user.email : emailOf(form, "contact_email"), nowIso(), mode,
        startup?.id ?? null,
      );
    audit(user?.id ?? null, "opportunity.submit", "opportunity", Number(r.lastInsertRowid));
  });
  const oppTitle = formText(form, "title_en", 140);
  await tellAdmins("opportunity", { en: `an opportunity to approve: ${oppTitle}`, ar: `فرصة بانتظار الموافقة: ${oppTitle}` }, "/admin/opportunities");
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
    // "native": people apply on Mixlat and the partner reviews them in this workspace; "external": a link to their own form.
    const mode = oneOf(form, "apply_mode", { external: 1, native: 1 }, "external");
    const r = db().prepare(
      `INSERT INTO opportunities (title_en, title_ar, org_name, category, city, stage, deadline, apply_url,
       description_en, description_ar, status, submitted_by, submitter_email, created_at, apply_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`
    ).run(
      str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, partner.name_en,
      oneOf(form, "category", OPPORTUNITY_CATEGORIES), oneOf(form, "city", CITIES),
      oneOf(form, "stage", { ...STAGES, any: 1 }, "any"), deadline,
      mode === "native" ? "" : safeUrl(str(form, "apply_url", 300)), str(form, "description_en", 2000),
      str(form, "description_ar", 2000, false) || null, user.id, user.email, nowIso(), mode,
    );
    const opportunityId = Number(r.lastInsertRowid);
    db().prepare("INSERT INTO partner_opportunities (partner_id, opportunity_id, created_at) VALUES (?, ?, ?)").run(partnerId, opportunityId, nowIso());
    audit(user.id, "partner.opportunity.submit", "opportunity", opportunityId, String(partnerId));
  });
  const partnerOpp = formText(form, "title_en", 140);
  await tellAdmins("opportunity", { en: `a partner opportunity to approve: ${partnerOpp}`, ar: `فرصة شريك بانتظار الموافقة: ${partnerOpp}` }, "/admin/opportunities");
  back(path, { sent: "1" });
}

/** Partner members keep their own public description and website current. Name, type, logo and consent stay with admins. */
export async function updatePartnerProfileAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account/partner`;
  const partnerId = Number(form.get("partner_id"));
  const member = user.roles.includes("partner") &&
    !!db().prepare("SELECT 1 FROM partner_members WHERE partner_id = ? AND user_id = ?").get(partnerId, user.id);
  if (!member && !hasRole(user, "admin")) back(path, { error: "forbidden" });
  await guarded(form, `${path}#profile-${partnerId}`, () => {
    db().prepare("UPDATE partners SET description_en = ?, description_ar = ?, website = ? WHERE id = ?").run(
      str(form, "description_en", 1500), str(form, "description_ar", 1500, false) || null,
      safeUrl(str(form, "website", 300, false)) || null, partnerId,
    );
  });
  audit(user.id, "partner.self_edit", "partner", partnerId);
  const slug = (db().prepare("SELECT slug FROM partners WHERE id = ?").get(partnerId) as { slug: string } | undefined)?.slug;
  if (slug) revalidatePath(`/${lang}/partners/${slug}`);
  back(`${path}#profile-${partnerId}`, { profile: "1" });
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
  const org = formText(form, "org_name");
  await tellAdmins("partner_inquiry", { en: `a partnership enquiry from ${org}`, ar: `طلب شراكة من ${org}` }, "/admin/inquiries");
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
  if (st) {
    await tellStartupTeam(st.id, null, "verification", (l) => ({
      kind: "verification",
      titleEn: decision === "verified" ? `${st.name_en} is now Mixlat Verified` : `Verification result for ${st.name_en}`,
      titleAr: decision === "verified" ? `تم توثيق ${st.name_ar ?? st.name_en}` : `نتيجة توثيق ${st.name_ar ?? st.name_en}`,
      bodyEn: note ?? undefined,
      bodyAr: note ?? undefined,
      href: `/${l}/account/startups/${st.id}`,
    }));
  }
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
  // A reason is kept with the item and shown to the submitter (required when rejecting, so they know what to fix).
  const note = str(form, "note", 500, false) || null;
  if (status === "rejected" && !note) back(`/${lang}/admin/opportunities#opp-${id}`, { error: "reason_required" });
  const before = db().prepare("SELECT status, title_en, title_ar, submitted_by, submitter_email FROM opportunities WHERE id = ?").get(id) as
    { status: string; title_en: string; title_ar: string | null; submitted_by: number | null; submitter_email: string | null } | undefined;
  if (!before) back(`/${lang}/admin/opportunities`, {});
  db().prepare("UPDATE opportunities SET status = ?, review_note = ? WHERE id = ?").run(status, status === "published" ? null : note, id);
  audit(admin.id, `opportunity.${status}`, "opportunity", id, note ?? undefined);
  if (before.status === "pending" && before.submitter_email && status !== "archived") {
    const published = status === "published";
    const l = before.submitted_by ? (userContact(before.submitted_by)?.lang ?? lang) : langForEmail(before.submitter_email, lang);
    await sendMail(before.submitter_email, templates.oppDecided(l, { title: l === "ar" ? (before.title_ar ?? before.title_en) : before.title_en, published, note, id }), "opportunity");
    if (before.submitted_by) {
      notifyUser(before.submitted_by, {
        kind: "opportunity",
        titleEn: published ? `Published: ${before.title_en}` : `Not published: ${before.title_en}`,
        titleAr: published ? `نُشرت: ${before.title_ar ?? before.title_en}` : `لم تُنشر: ${before.title_ar ?? before.title_en}`,
        bodyEn: note ?? undefined,
        bodyAr: note ?? undefined,
        href: published ? `/${l}/opportunities/${id}` : `/${l}/account#submissions`,
      });
    }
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
  // A hardware QR scanner types the whole QR payload ("MIXLAT-TICKET:ABC123"); accept it as well as the bare code.
  const code = String(form.get("code") ?? "").trim().toUpperCase().replace(/^MIXLAT-TICKET:/, "");
  const path = `/${lang}/admin/events/${eventId}`;
  const reg = db().prepare("SELECT id, checked_in_at FROM event_registrations WHERE event_id = ? AND ticket_code = ?").get(eventId, code) as
    | { id: number; checked_in_at: string | null } | undefined;
  if (!reg) back(path, { checkin: "missing" });
  // The registration id (not the name) goes in the address; the page shows the attendee's name to confirm identity.
  if (reg.checked_in_at) back(path, { checkin: "dup", reg: String(reg.id) });
  db().prepare("UPDATE event_registrations SET checked_in_at = ? WHERE id = ?").run(nowIso(), reg.id);
  audit(staff.id, "event.check_in", "registration", reg.id);
  back(path, { checkin: "ok", reg: String(reg.id) });
}

/** Start and end from a datetime-local pair: well-formed, end after start, and (for new or moved events) not in the past. */
function eventTimes(form: FormData, allowPastStart = false) {
  const startsAt = str(form, "starts_at", 16);
  const endsAt = str(form, "ends_at", 16);
  const ok = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
  if (!ok.test(startsAt) || !ok.test(endsAt) || endsAt <= startsAt) throw new FormError("dates");
  if (!allowPastStart && startsAt < baghdadNow()) throw new FormError("past_date");
  return { startsAt, endsAt };
}

export async function createEventAction(form: FormData) {
  const lang = langOf(form);
  const staff = await requireRole(lang, "admin", "organizer");
  const path = `/${lang}/admin/events`;
  await guarded(form, path, () => {
    const { startsAt, endsAt } = eventTimes(form);
    const titleEn = str(form, "title_en", 140);
    const base = latinSlug(titleEn, "event");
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
  if (!hasRole(staff, "admin")) {
    const evTitle = formText(form, "title_en", 140);
    await tellAdmins("event", { en: `an event to approve: ${evTitle}`, ar: `فعالية بانتظار الموافقة: ${evTitle}` }, "/admin/events");
  }
  back(path, { saved: "1" });
}

/** Organiser or admin edits an event. Registered people are told when the time or place changes. */
export async function updateEventAction(form: FormData) {
  const lang = langOf(form);
  const eventId = Number(form.get("event_id"));
  const staff = await requireEventStaff(lang, eventId);
  const path = `/${lang}/admin/events/${eventId}`;
  const before = db().prepare("SELECT * FROM events WHERE id = ?").get(eventId) as
    | { status: string; starts_at: string; ends_at: string; venue: string; city: string; format: string; title_en: string; title_ar: string | null } | undefined;
  if (!before || before.status === "cancelled") back(path, { error: "event_state" });
  let moved = false;
  await guarded(form, `${path}#edit`, () => {
    // An event already under way may keep its start; a new start must not be in the past.
    const startUnchanged = String(form.get("starts_at") ?? "") === before.starts_at.slice(0, 16);
    const { startsAt, endsAt } = eventTimes(form, startUnchanged);
    const registered = (db().prepare("SELECT COUNT(*) AS n FROM event_registrations WHERE event_id = ?").get(eventId) as { n: number }).n;
    const capacity = Math.max(1, Math.min(5000, Number(form.get("capacity")) || 50));
    if (capacity < registered) throw new FormError("capacity_low");
    const venue = str(form, "venue", 160);
    const city = oneOf(form, "city", CITIES);
    const format = oneOf(form, "format", EVENT_FORMATS);
    db().prepare(
      `UPDATE events SET title_en = ?, title_ar = ?, summary_en = ?, summary_ar = ?, type = ?, format = ?, city = ?, venue = ?,
       starts_at = ?, ends_at = ?, capacity = ? WHERE id = ?`,
    ).run(
      str(form, "title_en", 140), str(form, "title_ar", 140, false) || null, str(form, "summary_en", 600),
      str(form, "summary_ar", 600, false) || null, oneOf(form, "type", EVENT_TYPES), format, city, venue,
      `${startsAt}:00`, `${endsAt}:00`, capacity, eventId,
    );
    moved = before.starts_at.slice(0, 16) !== startsAt || before.ends_at.slice(0, 16) !== endsAt || before.venue !== venue || before.city !== city || before.format !== format;
  });
  audit(staff.id, "event.edit", "event", eventId, moved ? "moved" : undefined);
  if (moved && before.status === "published") {
    const ev = db().prepare("SELECT title_en, title_ar, venue, starts_at FROM events WHERE id = ?").get(eventId) as { title_en: string; title_ar: string | null; venue: string; starts_at: string };
    const regs = db().prepare("SELECT email, ticket_code, lang, user_id FROM event_registrations WHERE event_id = ?").all(eventId) as
      { email: string; ticket_code: string; lang: string | null; user_id: number | null }[];
    for (const r of regs) {
      const l: Locale = r.lang && isLocale(r.lang) ? r.lang : "en";
      const title = (l === "ar" ? ev.title_ar : null) ?? ev.title_en;
      await sendMail(r.email, templates.eventChanged(l, { title, venue: ev.venue, code: r.ticket_code, when: formatDate(ev.starts_at, l, { dateStyle: "full", timeStyle: "short" }) }), "event_changed");
      if (r.user_id) notifyUser(r.user_id, { kind: "event", titleEn: `Event details changed: ${ev.title_en}`, titleAr: `تغيّرت تفاصيل الفعالية: ${ev.title_ar ?? ev.title_en}`, href: `/${l}/tickets/${r.ticket_code}` });
    }
  }
  revalidatePath(`/${lang}/events`);
  back(path, { edited: moved ? "notified" : "1" });
}

/** Cancels an event: it leaves the listings, tickets stop working, and everyone registered is told. */
export async function cancelEventAction(form: FormData) {
  const lang = langOf(form);
  const eventId = Number(form.get("event_id"));
  const staff = await requireEventStaff(lang, eventId);
  const path = `/${lang}/admin/events/${eventId}`;
  if (form.get("confirm") !== "on") back(`${path}#cancel`, { error: "confirm_cancel" });
  const note = str(form, "note", 500, false) || null;
  const changed = db().prepare("UPDATE events SET status = 'cancelled', review_note = COALESCE(?, review_note) WHERE id = ? AND status IN ('published', 'pending')").run(note, eventId).changes;
  if (!changed) back(path, { error: "event_state" });
  audit(staff.id, "event.cancel", "event", eventId, note ?? undefined);
  const ev = db().prepare("SELECT title_en, title_ar, starts_at FROM events WHERE id = ?").get(eventId) as { title_en: string; title_ar: string | null; starts_at: string };
  const regs = db().prepare("SELECT email, lang, user_id FROM event_registrations WHERE event_id = ?").all(eventId) as { email: string; lang: string | null; user_id: number | null }[];
  for (const r of regs) {
    const l: Locale = r.lang && isLocale(r.lang) ? r.lang : "en";
    await sendMail(r.email, templates.eventCancelled(l, { title: (l === "ar" ? ev.title_ar : null) ?? ev.title_en, when: formatDate(ev.starts_at, l, { dateStyle: "full", timeStyle: "short" }), note }), "event_cancelled");
    if (r.user_id) notifyUser(r.user_id, { kind: "event", titleEn: `Cancelled: ${ev.title_en}`, titleAr: `أُلغيت: ${ev.title_ar ?? ev.title_en}`, bodyEn: note ?? undefined, bodyAr: note ?? undefined, href: `/${l}/events` });
  }
  revalidatePath(`/${lang}/events`);
  back(path, { cancelled: String(regs.length) });
}

/** A signed-in attendee gives up their seat before the event starts. */
export async function cancelRegistrationAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const code = String(form.get("code") ?? "");
  const backTo = String(form.get("back") ?? `/${lang}/account`);
  const path = backTo.startsWith(`/${lang}/`) ? backTo : `/${lang}/account`;
  const reg = db()
    .prepare("SELECT r.id, r.event_id, r.checked_in_at, e.starts_at FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE r.ticket_code = ? AND r.user_id = ?")
    .get(code, user.id) as { id: number; event_id: number; checked_in_at: string | null; starts_at: string } | undefined;
  if (!reg) back(path, {});
  if (reg.checked_in_at || reg.starts_at.slice(0, 16) <= baghdadNow()) back(path, { error: "event_started" });
  db().prepare("DELETE FROM event_registrations WHERE id = ?").run(reg.id);
  audit(user.id, "event.unregister", "event", reg.event_id);
  revalidatePath(`/${lang}/events`);
  back(path, { unregistered: "1" });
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

/** Suspend or restore an account. Suspending also ends every open session, so it takes effect at once. */
export async function setUserDisabledAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const userId = Number(form.get("user_id"));
  const disable = form.get("op") === "disable";
  if (disable) {
    if (userId === admin.id) back(`/${lang}/admin/users`, { error: "self_disable" });
    const isAdmin = db().prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'admin'").get(userId);
    if (isAdmin) back(`/${lang}/admin/users`, { error: "admin_disable" });
  }
  tx(() => {
    db().prepare("UPDATE users SET disabled_at = ? WHERE id = ?").run(disable ? nowIso() : null, userId);
    if (disable) db().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    audit(admin.id, disable ? "user.disable" : "user.enable", "user", userId);
  });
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
    db().prepare("DELETE FROM mentors WHERE is_sample = 1").run();
    db().prepare("DELETE FROM media_items WHERE is_sample = 1").run();
    db().prepare("DELETE FROM cohorts WHERE is_sample = 1").run();
    db().prepare("DELETE FROM investor_profiles WHERE is_sample = 1").run();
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
  const from = formText(form, "name");
  await tellAdmins("contact", { en: `a contact message from ${from}`, ar: `رسالة تواصل من ${from}` }, "/admin/inquiries");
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
    const mentor = db().prepare("SELECT id, user_id, name_en, name_ar FROM mentors WHERE id = ? AND status = 'vetted'").get(mentorId) as
      | { id: string; user_id: number | null; name_en: string; name_ar: string | null } | undefined;
    if (!mentor) throw new FormError("missing");
    const topic = str(form, "topic", 1000);
    const startupName = str(form, "startup_name", 120, false) || null;
    const open = db()
      .prepare("SELECT mentor_id FROM mentorship_requests WHERE user_id = ? AND status IN ('open', 'scheduled')")
      .all(user.id) as { mentor_id: string }[];
    if (open.some((r) => r.mentor_id === mentorId)) throw new FormError("mentor_dup");
    if (open.length >= MAX_OPEN_MENTOR_REQUESTS) throw new FormError("mentor_cap");
    const { lastInsertRowid } = db()
      .prepare("INSERT INTO mentorship_requests (user_id, mentor_id, startup_name, topic, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(user.id, mentorId, startupName, topic, nowIso());
    audit(user.id, "mentorship.request", "mentorship_request", Number(lastInsertRowid), mentorId);
    if (mentor.user_id) {
      const mc = userContact(mentor.user_id);
      const ml = mc?.lang ?? lang;
      if (mc) await sendMail(mc.email, templates.mentorshipRequested(ml, { requester: user.name, topic: topic.slice(0, 600), link: `/${ml}/account/mentor` }), "mentorship_request");
      notifyUser(mentor.user_id, {
        kind: "mentorship",
        titleEn: `New mentorship request from ${user.name}`,
        titleAr: `طلب إرشاد جديد من ${user.name}`,
        bodyEn: topic.slice(0, 140),
        bodyAr: topic.slice(0, 140),
        href: `/${ml}/account/mentor`,
      });
    }
  });
  back(path, { requested: "1" });
}

/** Founder withdraws an open mentorship request (frees a slot). */
export async function cancelMentorshipAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const changed = db()
    .prepare("UPDATE mentorship_requests SET status = 'cancelled', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('open', 'scheduled')")
    .run(nowIso(), id, user.id).changes;
  if (changed) {
    audit(user.id, "mentorship.cancel", "mentorship_request", id);
    // The mentor may have set time aside: tell them the request is off.
    const row = db()
      .prepare("SELECT r.topic, m.user_id AS mentor_user_id FROM mentorship_requests r JOIN mentors m ON m.id = r.mentor_id WHERE r.id = ?")
      .get(id) as { topic: string; mentor_user_id: number | null } | undefined;
    const mentor = row?.mentor_user_id ? userContact(row.mentor_user_id) : undefined;
    if (row && mentor && row.mentor_user_id) {
      await sendMail(mentor.email, templates.mentorshipWithdrawn(mentor.lang, { requester: user.name, topic: row.topic.slice(0, 120) }), "mentorship_withdrawn");
      notifyUser(row.mentor_user_id, {
        kind: "mentorship",
        titleEn: `${user.name} withdrew a mentorship request`,
        titleAr: `سحب ${user.name} طلب إرشاد`,
        bodyEn: row.topic.slice(0, 140),
        bodyAr: row.topic.slice(0, 140),
        href: `/${mentor.lang}/account/mentor`,
      });
    }
  }
  back(`/${lang}/programs`, { saved: "1" });
}

/** Mentor responds to an incoming request: schedule, complete, or decline. */
export async function mentorRespondAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const path = `/${lang}/account/mentor`;
  const row = db().prepare(
    `SELECT mr.id, mr.user_id AS founder_id, mr.mentor_id, m.user_id AS mentor_user_id, m.name_en, m.name_ar
     FROM mentorship_requests mr JOIN mentors m ON m.id = mr.mentor_id WHERE mr.id = ?`
  ).get(id) as { id: number; founder_id: number; mentor_id: string; mentor_user_id: number | null; name_en: string; name_ar: string | null } | undefined;
  if (!row || (row.mentor_user_id !== user.id && !hasRole(user, "admin"))) back(path, { error: "mentor_forbidden" });
  const decision = oneOf(form, "decision", { scheduled: 1, completed: 1, declined: 1 });
  let scheduledAt: string | null = null;
  let meetingUrl: string | null = null;
  let note: string | null = null;
  await guarded(form, path, () => {
    scheduledAt = str(form, "scheduled_at", 60, false) || null;
    meetingUrl = safeUrl(str(form, "meeting_url", 300, false)) || null;
    note = str(form, "mentor_note", 800, false) || null;
    // Only live requests can change: a withdrawn, declined or completed request stays as it is.
    const changed = db().prepare(
      `UPDATE mentorship_requests
       SET status = ?, scheduled_at = COALESCE(?, scheduled_at), meeting_url = COALESCE(?, meeting_url), mentor_note = COALESCE(?, mentor_note), updated_at = ?
       WHERE id = ? AND status IN ('open', 'scheduled')`
    ).run(decision, scheduledAt, meetingUrl, note, nowIso(), id).changes;
    if (!changed) throw new FormError("mentor_state");
    audit(user.id, `mentorship.${decision}`, "mentorship_request", id);
  });
  const founder = userContact(row.founder_id);
  if (founder) {
    const mName = (founder.lang === "ar" ? row.name_ar : null) ?? row.name_en;
    await sendMail(
      founder.email,
      templates.mentorshipUpdate(founder.lang, { mentor: mName, status: decision, scheduledAt, meetingUrl, note }),
      "mentorship_update",
    );
    notifyUser(row.founder_id, {
      kind: "mentorship",
      titleEn: `${row.name_en} updated your mentorship request (${decision})`,
      titleAr: `حدّث ${row.name_ar ?? row.name_en} طلب الإرشاد الخاص بك`,
      bodyEn: scheduledAt ? `Scheduled: ${scheduledAt}` : note ?? undefined,
      bodyAr: scheduledAt ? `الموعد: ${scheduledAt}` : note ?? undefined,
      href: `/${founder.lang}/programs`,
    });
  }
  back(path, { saved: "1" });
}

/** Admin closes a request (frees one of the founder's two slots) or reopens it. */
export async function mentorshipStatusAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const id = Number(form.get("id"));
  const status = form.get("status") === "closed" ? "closed" : "open";
  // Admins can close a live request, or reopen one they closed themselves; finished or withdrawn requests keep their status.
  const from = status === "closed" ? "status IN ('open', 'scheduled')" : "status = 'closed'";
  const changed = db().prepare(`UPDATE mentorship_requests SET status = ?, updated_at = ? WHERE id = ? AND ${from}`).run(status, nowIso(), id).changes;
  if (!changed) back(`/${lang}/admin/inquiries`, { error: "mentor_state" });
  audit(admin.id, `mentorship.${status}`, "mentorship_request", id);
  const req = db().prepare("SELECT user_id FROM mentorship_requests WHERE id = ?").get(id) as { user_id: number } | undefined;
  const who = req ? userContact(req.user_id) : undefined;
  if (req && who) {
    notifyUser(req.user_id, {
      kind: "mentorship",
      titleEn: status === "closed" ? "The Mixlat team closed your mentorship request" : "Your mentorship request was reopened",
      titleAr: status === "closed" ? "أغلق فريق ميكسلات طلب الإرشاد الخاص بك" : "أُعيد فتح طلب الإرشاد الخاص بك",
      href: `/${who.lang}/programs`,
    });
  }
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

/** Signed-in change: needs the current password; signs out every other device and emails a notice. */
export async function changePasswordAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account?pwform=1#change-password`;
  await guarded(form, path, async () => {
    await rateLimit("change-password", 5);
    const row = db().prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string } | undefined;
    if (!row || !verifyPassword(str(form, "current_password", 200), row.password_hash)) throw new FormError("current_password");
    const password = str(form, "password", 200);
    if (password.length < 10) throw new FormError("weak");
    const current = await currentSessionHash();
    tx(() => {
      db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), user.id);
      db().prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(user.id, current ?? "");
      db().prepare("DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL").run(user.id);
    });
  });
  audit(user.id, "password.change", "user", user.id);
  const who = userContact(user.id);
  if (who) await sendMail(who.email, templates.passwordChanged(who.lang), "password_changed");
  back(`/${lang}/account#change-password`, { pwchanged: "1" });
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

/** Owner, team manager or admin. */
async function requireStartupOwner(lang: Locale, startupId: number) {
  const user = await requireUser(lang);
  const s = getStartupById(startupId);
  if (!s || !canManageStartup(user, s)) back(`/${lang}/account`, { error: "forbidden" });
  return { user, s };
}

/** Only the owner (or an admin): for removing people and changing who may edit. */
async function requireStartupOwnerOnly(lang: Locale, startupId: number) {
  const user = await requireUser(lang);
  const s = getStartupById(startupId);
  if (!s || (s.owner_id !== user.id && !hasRole(user, "admin"))) back(`/${lang}/account/startups/${startupId}`, { error: "owner_only" });
  return { user, s };
}

/** Emails and notifies the owner and every team manager, each in their own language. */
async function tellStartupTeam(
  startupId: number,
  mail: ((l: Locale) => { subject: string; body: string }) | null,
  mailKind: string,
  note: (l: Locale) => Parameters<typeof notifyUser>[1],
  exceptUserId?: number,
) {
  for (const id of startupManagerIds(startupId)) {
    if (id === exceptUserId) continue;
    const who = userContact(id);
    if (!who) continue;
    if (mail) await sendMail(who.email, mail(who.lang), mailKind);
    notifyUser(id, note(who.lang));
  }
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
  const { user, s } = await requireStartupOwner(lang, startupId);
  let token = "";
  let title = "";
  let email = "";
  await guarded(form, path, async () => {
    title = str(form, "title", 80);
    // Optional: Mixlat emails the link too, in the invitee's language if they already have an account.
    if (String(form.get("email") ?? "").trim()) {
      email = emailOf(form);
      await rateLimit("team-invite-mail", 20, 24 * 3600_000);
    }
    const secret = newLinkSecret();
    token = secret.token;
    db()
      .prepare("INSERT INTO startup_invites (token_hash, startup_id, title, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(secret.hash, startupId, title, user.id, new Date(Date.now() + 7 * 86400_000).toISOString(), nowIso());
  });
  audit(user.id, "team.invite", "startup", startupId, email ? "emailed" : undefined);
  if (email) {
    const l = langForEmail(email, lang);
    await sendMail(email, templates.teamInvite(l, { startup: s.name_en, inviter: user.name, title, link: `/${l}/invite/${token}` }), "team_invite");
  }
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
  // Joining puts the person's name on a public team list, so the email behind the account must be confirmed first.
  if (!user.email_verified_at) back(`/${lang}/invite/${token}`, { error: "unverified" });
  const s = getStartupById(row.startup_id);
  const exists = db().prepare("SELECT 1 FROM startup_members WHERE startup_id = ? AND user_id = ?").get(row.startup_id, user.id);
  if (!exists) {
    tx(() => {
      db().prepare("INSERT INTO startup_members (startup_id, user_id, title) VALUES (?, ?, ?)").run(row.startup_id, user.id, row.title);
      db().prepare("UPDATE startup_invites SET used_by = ?, used_at = ? WHERE token_hash = ?").run(user.id, nowIso(), hashSecret(token));
    });
    audit(user.id, "team.join", "startup", row.startup_id);
    if (s) {
      await tellStartupTeam(s.id, null, "team_join", (l) => ({
        kind: "team",
        titleEn: `${user.name} joined the ${s.name_en} team`,
        titleAr: `انضمّ ${user.name} إلى فريق ${s.name_ar ?? s.name_en}`,
        href: `/${l}/account/startups/${s.id}#team`,
      }), user.id);
    }
  }
  revalidatePath(`/${lang}/startups/${s?.slug}`);
  back(`/${lang}/startups/${s?.slug}`, { joined: exists ? "already" : "1" });
}

export async function removeMemberAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const memberId = Number(form.get("user_id"));
  const { user, s } = await requireStartupOwnerOnly(lang, startupId);
  if (memberId !== s?.owner_id) {
    const removed = db().prepare("DELETE FROM startup_members WHERE startup_id = ? AND user_id = ?").run(startupId, memberId).changes;
    audit(user.id, "team.remove", "startup", startupId, String(memberId));
    const who = removed ? userContact(memberId) : undefined;
    if (who) {
      notifyUser(memberId, {
        kind: "team",
        titleEn: `You were removed from the ${s.name_en} team`,
        titleAr: `أُزلت من فريق ${s.name_ar ?? s.name_en}`,
        href: `/${who.lang}/account`,
      });
    }
  }
  back(`/${lang}/account/startups/${startupId}`, { team: "1" });
}

/** The owner decides who may edit the startup ("manager") and who is only listed ("member"). */
export async function setMemberRoleAction(form: FormData) {
  const lang = langOf(form);
  const startupId = Number(form.get("startup_id"));
  const memberId = Number(form.get("user_id"));
  const role = form.get("role") === "member" ? "member" : "manager";
  const { user } = await requireStartupOwnerOnly(lang, startupId);
  const r = db().prepare("UPDATE startup_members SET role = ? WHERE startup_id = ? AND user_id = ?").run(role, startupId, memberId);
  if (r.changes) audit(user.id, `team.role_${role}`, "startup", startupId, String(memberId));
  back(`/${lang}/account/startups/${startupId}`, { team: "1" });
}

/** A team member takes themselves off a startup. The owner cannot leave (they delete or hand over instead). */
export async function leaveTeamAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const startupId = Number(form.get("startup_id"));
  const s = getStartupById(startupId);
  if (!s) back(`/${lang}/account`, {});
  if (s.owner_id === user.id) back(`/${lang}/account`, { error: "owner_leave" });
  const r = db().prepare("DELETE FROM startup_members WHERE startup_id = ? AND user_id = ?").run(startupId, user.id);
  if (r.changes) {
    audit(user.id, "team.leave", "startup", startupId);
    await tellStartupTeam(startupId, null, "team_leave", (l) => ({
      kind: "team",
      titleEn: `${user.name} left the ${s.name_en} team`,
      titleAr: `غادر ${user.name} فريق ${s.name_en}`,
      href: `/${l}/account/startups/${startupId}#team`,
    }), user.id);
    revalidatePath(`/${lang}/startups/${s.slug}`);
  }
  back(`/${lang}/account`, { left: "1" });
}


/** The language a person chose on their account, for emails sent to them by someone else (falls back to `fallback`). */
function langForEmail(email: string, fallback: Locale): Locale {
  const u = db().prepare("SELECT locale FROM users WHERE email = ?").get(email.toLowerCase()) as { locale: string } | undefined;
  return u && isLocale(u.locale) ? u.locale : fallback;
}

/** Email and preferred language of a member, for notifications. */
/** Emails and notifies every active admin that something is waiting in a review queue (`page` has no language prefix). */
async function tellAdmins(kind: string, what: { en: string; ar: string }, page: string) {
  const admins = db()
    .prepare("SELECT DISTINCT u.id FROM users u JOIN user_roles r ON r.user_id = u.id WHERE r.role = 'admin' AND u.disabled_at IS NULL")
    .all() as { id: number }[];
  for (const { id } of admins) {
    const who = userContact(id);
    if (!who) continue;
    const link = `/${who.lang}${page}`;
    await sendMail(who.email, templates.adminReview(who.lang, { what: what[who.lang], link }), `admin_${kind}`);
    notifyUser(id, { kind: "admin", titleEn: `To review: ${what.en}`, titleAr: `للمراجعة: ${what.ar}`, href: link });
  }
}

/** A submitted form value, trimmed and shortened, for alert text (only used after the form has passed validation). */
const formText = (form: FormData, key: string, max = 120) => String(form.get(key) ?? "").trim().slice(0, max);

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
  const target = db().prepare("SELECT disabled_at FROM users WHERE id = ?").get(row.user_id) as { disabled_at: string | null } | undefined;
  if (target?.disabled_at) back(`/${lang}/auth/magic/${token}`, { error: "disabled" });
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
  const ev = db().prepare("SELECT starts_at FROM events WHERE id = ?").get(eventId) as { starts_at: string } | undefined;
  if (!ev || hoursUntil(ev.starts_at) > MANUAL_REMINDER_HOURS) back(`/${lang}/admin/events/${eventId}`, { error: "remind_early" });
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
    .prepare("SELECT id, title_en, title_ar, org_name, startup_id, submitted_by, submitter_email FROM opportunities WHERE id = ? AND status = 'published' AND apply_mode = 'native' AND deadline >= date('now')")
    .get(id) as { id: number; title_en: string; title_ar: string | null; org_name: string; startup_id: number | null; submitted_by: number | null; submitter_email: string | null } | undefined;
  if (!o) redirect(`/${lang}/opportunities`);
  let name = "";
  let applicantEmail = "";
  await guarded(form, path, async () => {
    honeypot(form);
    await rateLimit("apply", 10);
    name = str(form, "name", 120);
    const email = emailOf(form);
    applicantEmail = email;
    if (db().prepare("SELECT 1 FROM opportunity_applications WHERE opportunity_id = ? AND email = ?").get(id, email)) throw new FormError("applied");
    db()
      .prepare("INSERT INTO opportunity_applications (opportunity_id, user_id, name, email, phone, link, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id, user?.id ?? null, name, email, str(form, "phone", 40, false) || null, safeUrl(str(form, "link", 300, false)) || null, str(form, "message", 3000), nowIso());
  });
  audit(user?.id ?? null, "opportunity.apply", "opportunity", id);
  if (o.submitter_email) await sendMail(o.submitter_email, templates.application(langForEmail(o.submitter_email, lang), { title: o.title_en, name }), "application");
  // Jobs posted for a startup: its team reviews applications too.
  if (o.startup_id) {
    await tellStartupTeam(o.startup_id, (l) => templates.application(l, { title: o.title_en, name }), "application", (l) => ({
      kind: "application",
      titleEn: `New application: ${o.title_en}`,
      titleAr: `طلب جديد على: ${o.title_ar ?? o.title_en}`,
      bodyEn: name,
      bodyAr: name,
      href: `/${l}/account#applications`,
    }), o.submitted_by ?? undefined);
  }
  // Confirmation for the applicant, in their language (the page language if they have no account).
  const al = langForEmail(applicantEmail, lang);
  await sendMail(applicantEmail, templates.applicationReceived(al, { title: al === "ar" ? (o.title_ar ?? o.title_en) : o.title_en, org: o.org_name, id: o.id }), "application_received");
  back(path, { sent: "1" });
}

export async function applicationStatusAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { new: 1, reviewed: 1, shortlisted: 1, declined: 1 });
  const row = db()
    .prepare(
      `SELECT o.submitted_by, o.startup_id, o.title_en, o.title_ar, o.org_name, po.partner_id, a.status AS current, a.email, a.user_id
       FROM opportunity_applications a
       JOIN opportunities o ON o.id = a.opportunity_id
       LEFT JOIN partner_opportunities po ON po.opportunity_id = o.id
       WHERE a.id = ?`
    )
    .get(id) as {
      submitted_by: number | null; startup_id: number | null; title_en: string; title_ar: string | null; org_name: string;
      partner_id: number | null; current: string; email: string; user_id: number | null;
    } | undefined;
  const isPartnerMember = row?.partner_id
    ? !!db().prepare("SELECT 1 FROM partner_members WHERE partner_id = ? AND user_id = ?").get(row.partner_id, user.id)
    : false;
  const isStartupTeam = !!row?.startup_id && canManageStartup(user, getStartupById(row.startup_id));
  if (row && (row.submitted_by === user.id || isPartnerMember || isStartupTeam || hasRole(user, "admin"))) {
    db().prepare("UPDATE opportunity_applications SET status = ? WHERE id = ?").run(status, id);
    audit(user.id, `application.${status}`, "application", id);
    // Tell the applicant when their application moves forward or is declined ("new" is only the reviewer's undo).
    if (status !== row.current && status !== "new") {
      const l = row.user_id ? (userContact(row.user_id)?.lang ?? lang) : langForEmail(row.email, lang);
      const title = l === "ar" ? (row.title_ar ?? row.title_en) : row.title_en;
      await sendMail(row.email, templates.applicationStatus(l, { title, org: row.org_name, status }), "application_status");
      if (row.user_id) {
        notifyUser(row.user_id, {
          kind: "application",
          titleEn: `Your application for ${row.title_en}: ${statusLabel(status, "en")}`,
          titleAr: `طلبك على ${row.title_ar ?? row.title_en}: ${statusLabel(status, "ar")}`,
          href: `/${l}/account#my-applications`,
        });
      }
    }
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
    await tellStartupTeam(startupId, (l) => templates.partnerIntro(l, { org: inquiry.org_name, startup: s.name_en, note }), "partner_intro", (l) => ({
      kind: "intro",
      titleEn: `${inquiry.org_name} would like to meet ${s.name_en}`,
      titleAr: `ترغب ${inquiry.org_name} في التعرّف على ${s.name_en}`,
      href: `/${l}/account#partner-inbox`,
    }));
  }
  back(`/${lang}/admin/inquiries`, { intro: "1" });
}

export async function decidePartnerIntroAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const accept = form.get("decision") === "accept";
  const row = db()
    .prepare(`SELECT pi.id, pi.status, s.id AS startup_id, s.owner_id, s.name_en AS startup, q.org_name, q.contact_name, q.email, q.phone
              FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id WHERE pi.id = ?`)
    .get(id) as { id: number; status: string; startup_id: number; owner_id: number | null; startup: string; org_name: string; contact_name: string; email: string; phone: string | null } | undefined;
  if (!row || !canManageStartup(user, { id: row.startup_id, owner_id: row.owner_id }) || row.status !== "proposed") back(`/${lang}/account`, {});
  db().prepare("UPDATE partner_intros SET status = ?, decided_at = ? WHERE id = ?").run(accept ? "accepted" : "declined", nowIso(), id);
  audit(user.id, `partner_intro.${accept ? "accept" : "decline"}`, "partner_intro", id);
  if (accept) {
    // Both sides opted in (the partner by enquiring, the founder now): exchange contacts.
    const founder = `${user.name} <${user.email}>${user.phone ? ` · ${user.phone}` : ""}`;
    const partner = `${row.contact_name}, ${row.org_name} <${row.email}>${row.phone ? ` · ${row.phone}` : ""}`;
    await sendMail(row.email, templates.partnerIntroAccepted(langForEmail(row.email, "en"), { other: row.startup, contact: founder }), "partner_intro_accepted");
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
  await tellAdmins("founder_verification", { en: `founder verification for ${user.name}`, ar: `توثيق مؤسس: ${user.name}` }, "/admin/verification");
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
  if (who) {
    await sendMail(who.email, templates.founderVerified(who.lang, { verified, note }), "founder_verification");
    notifyUser(id, {
      kind: "verification",
      titleEn: verified ? "You're a verified founder" : "Founder verification: not approved yet",
      titleAr: verified ? "تم توثيقك كمؤسس" : "توثيق المؤسس: لم تتم الموافقة بعد",
      bodyEn: note ?? undefined,
      bodyAr: note ?? undefined,
      href: `/${who.lang}/account#founder`,
    });
  }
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
    if (who && ev.organizer_id && ev.organizer_id !== admin.id) {
      await sendMail(who.email, templates.eventReviewed(who.lang, { title: ev.title_en, approved, note, slug: ev.slug }), "event_review");
      notifyUser(ev.organizer_id, {
        kind: "event",
        titleEn: approved ? `Your event is live: ${ev.title_en}` : `Your event was not published: ${ev.title_en}`,
        titleAr: approved ? `نُشرت فعاليتك: ${ev.title_en}` : `لم تُنشر فعاليتك: ${ev.title_en}`,
        bodyEn: note ?? undefined,
        bodyAr: note ?? undefined,
        href: approved ? `/${who.lang}/events/${ev.slug}` : `/${who.lang}/admin/events`,
      });
    }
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


// ---------- startup readiness ----------
export async function toggleReadinessAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const startupId = Number(form.get("startup_id"));
  const itemId = String(form.get("item_id") ?? "");
  const backTo = String(form.get("back") ?? `/${lang}/programs?tab=ventures`);
  const safeBack = backTo.startsWith(`/${lang}/`) ? backTo : `/${lang}/programs?tab=ventures`;
  if (!(READINESS_ITEM_IDS as readonly string[]).includes(itemId)) back(safeBack, { error: "invalid" });
  const s = getStartupById(startupId);
  if (!s || !canManageStartup(user, s)) back(safeBack, { error: "forbidden" });
  const exists = db().prepare("SELECT 1 FROM startup_readiness WHERE startup_id = ? AND item_id = ?").get(startupId, itemId);
  if (exists) {
    db().prepare("DELETE FROM startup_readiness WHERE startup_id = ? AND item_id = ?").run(startupId, itemId);
  } else {
    db().prepare("INSERT INTO startup_readiness (startup_id, item_id, completed_by, updated_at) VALUES (?, ?, ?, ?)").run(startupId, itemId, user.id, nowIso());
  }
  audit(user.id, exists ? "readiness.uncheck" : "readiness.check", "startup", startupId, itemId);
  revalidatePath(`/${lang}/programs`);
  revalidatePath(`/${lang}/account/founder`);
  revalidatePath(`/${lang}/account/startups/${startupId}`);
  back(safeBack, { saved: "1" });
}

// ---------- pitch deck expiring watermarked links & access requests ----------
export async function createDeckLinkAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const startupId = Number(form.get("startup_id"));
  const path = `/${lang}/account/startups/${startupId}#deck`;
  const s = getStartupById(startupId);
  if (!s || !canManageStartup(user, s)) back(path, { error: "forbidden" });
  if (!s.deck_file) back(path, { error: "deck_missing" });
  await guarded(form, path, () => {
    const email = emailOf(form, "recipient_email");
    const name = str(form, "recipient_name", 120, false) || null;
    const days = form.get("days") === "7" ? 7 : 14;
    const expires = new Date(Date.now() + days * 86400_000).toISOString();
    const token = randomBytes(18).toString("base64url");
    db().prepare(
      "INSERT INTO deck_links (startup_id, token, recipient_email, recipient_name, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(startupId, token, email, name, user.id, expires, nowIso());
    audit(user.id, "deck.link_create", "startup", startupId, email);
  });
  back(path, { deck: "link_created" });
}

export async function revokeDeckLinkAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const row = db().prepare("SELECT d.startup_id, s.owner_id FROM deck_links d JOIN startups s ON s.id = d.startup_id WHERE d.id = ?").get(id) as
    | { startup_id: number; owner_id: number | null } | undefined;
  if (!row || !canManageStartup(user, { id: row.startup_id, owner_id: row.owner_id })) redirect(`/${lang}/account`);
  db().prepare("UPDATE deck_links SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL").run(nowIso(), id);
  audit(user.id, "deck.link_revoke", "deck_link", id);
  back(`/${lang}/account/startups/${row.startup_id}#deck`, { deck: "revoked" });
}

export async function requestDeckAccessAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const startupId = Number(form.get("startup_id"));
  const s = getStartupById(startupId);
  if (!s || !s.deck_file) redirect(`/${lang}/startups`);
  const backTo = String(form.get("back") ?? `/${lang}/startups/${s.slug}#deck-access`);
  const path = backTo.startsWith(`/${lang}/`) ? backTo : `/${lang}/startups/${s.slug}#deck-access`;
  // Nothing to ask for when the person can already open the deck (owner, team, investors, members-visible decks).
  if (canViewDeck(user, s)) back(path, {});
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("deck-req", 10, 24 * 3600_000);
    const existing = db().prepare("SELECT id FROM deck_access_requests WHERE startup_id = ? AND user_id = ? AND status = 'pending'").get(startupId, user.id);
    if (existing) throw new FormError("deck_req_dup");
    const note = str(form, "note", 500, false) || null;
    const { lastInsertRowid } = db()
      .prepare("INSERT INTO deck_access_requests (startup_id, user_id, note, created_at) VALUES (?, ?, ?, ?)")
      .run(startupId, user.id, note, nowIso());
    audit(user.id, "deck.access_request", "deck_access_request", Number(lastInsertRowid), String(startupId));
    await tellStartupTeam(startupId, (l) => templates.deckAccessRequested(l, { startup: s.name_en, startupId, requester: user.name, note }), "deck_request", (l) => ({
      kind: "deck",
      titleEn: `${user.name} requested ${s.name_en}'s pitch deck`,
      titleAr: `طلب ${user.name} الاطلاع على العرض التقديمي لـ ${s.name_en}`,
      bodyEn: note ?? undefined,
      bodyAr: note ?? undefined,
      href: `/${l}/account/startups/${startupId}#deck`,
    }));
  });
  back(path, { deckreq: "sent" });
}

export async function decideDeckAccessAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const decision = form.get("decision") === "approve" ? "approved" : "declined";
  const req = db().prepare(
    `SELECT r.id, r.startup_id, r.user_id, r.status, s.owner_id, s.name_en, s.deck_file, u.name AS req_name, u.email AS req_email, u.locale AS req_locale
     FROM deck_access_requests r
     JOIN startups s ON s.id = r.startup_id
     JOIN users u ON u.id = r.user_id
     WHERE r.id = ?`
  ).get(id) as {
    id: number; startup_id: number; user_id: number; status: string; owner_id: number | null; name_en: string;
    deck_file: string | null; req_name: string; req_email: string; req_locale: string;
  } | undefined;
  if (!req || !canManageStartup(user, { id: req.startup_id, owner_id: req.owner_id })) redirect(`/${lang}/account`);
  const path = `/${lang}/account/startups/${req.startup_id}#deck`;
  if (req.status !== "pending") back(path, {});
  if (decision === "approved" && !req.deck_file) back(path, { error: "deck_missing" });
  let token = "";
  let expires = "";
  tx(() => {
    db().prepare("UPDATE deck_access_requests SET status = ?, decided_at = ? WHERE id = ?").run(decision, nowIso(), id);
    if (decision === "approved") {
      token = randomBytes(18).toString("base64url");
      expires = new Date(Date.now() + 14 * 86400_000).toISOString();
      db().prepare(
        "INSERT INTO deck_links (startup_id, token, recipient_email, recipient_name, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(req.startup_id, token, req.req_email, req.req_name, user.id, expires, nowIso());
    }
    audit(user.id, `deck.access_${decision}`, "deck_access_request", id);
  });
  const recLang: Locale = isLocale(req.req_locale) ? req.req_locale : "en";
  if (decision === "approved") {
    const link = `/${recLang}/deck/${token}`;
    await sendMail(req.req_email, templates.deckAccessApproved(recLang, { startup: req.name_en, link, expiresAt: formatDate(expires, recLang) }), "deck_approved");
    notifyUser(req.user_id, {
      kind: "deck",
      titleEn: `${req.name_en} shared their pitch deck with you`,
      titleAr: `شارك ${req.name_en} العرض التقديمي معك`,
      href: link,
    });
  } else {
    notifyUser(req.user_id, {
      kind: "deck",
      titleEn: `Pitch deck request for ${req.name_en} was declined`,
      titleAr: `تم الاعتذار عن طلب الاطلاع على عرض ${req.name_en}`,
    });
  }
  back(path, { deck: "saved" });
}

// ---------- bookmarks & notifications ----------
export async function toggleBookmarkAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const targetType = oneOf(form, "target_type", { startup: 1, event: 1, opportunity: 1 });
  const targetId = Number(form.get("target_id"));
  const backRaw = String(form.get("back") ?? `/${lang}/account`);
  const safeBack = backRaw.startsWith(`/${lang}/`) ? backRaw : `/${lang}/account`;
  if (!Number.isInteger(targetId) || targetId <= 0) back(safeBack, {});
  const exists = db().prepare("SELECT 1 FROM user_bookmarks WHERE user_id = ? AND target_type = ? AND target_id = ?").get(user.id, targetType, targetId);
  if (exists) {
    db().prepare("DELETE FROM user_bookmarks WHERE user_id = ? AND target_type = ? AND target_id = ?").run(user.id, targetType, targetId);
  } else {
    db().prepare("INSERT OR IGNORE INTO user_bookmarks (user_id, target_type, target_id, created_at) VALUES (?, ?, ?, ?)").run(user.id, targetType, targetId, nowIso());
  }
  revalidatePath(safeBack);
  revalidatePath(`/${lang}/account`);
  back(safeBack, {});
}

export async function markNotificationsReadAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id") ?? 0);
  if (id > 0) {
    db().prepare("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL").run(nowIso(), id, user.id);
  } else {
    db().prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(nowIso(), user.id);
  }
  revalidatePath(`/${lang}/account`);
  back(`/${lang}/account#notifications`, { saved: "1" });
}

// ---------- vetted investor directory ----------
export async function applyInvestorProfileAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/investors#apply-investor`;
  await guarded(form, path, () => {
    requireVerifiedEmail(user);
    const orgName = str(form, "org_name", 140);
    const kind = oneOf(form, "investor_kind", INVESTOR_KINDS);
    const thesisEn = str(form, "thesis_en", 1200);
    const thesisAr = str(form, "thesis_ar", 1200, false) || null;
    const website = safeUrl(str(form, "website", 300, false)) || null;
    const evidence = str(form, "evidence", 1000);
    const sectors = form.getAll("sectors").map(String).filter((k) => k in SECTORS);
    const stages = form.getAll("stages").map(String).filter((k) => k in STAGES);
    const cities = form.getAll("cities").map(String).filter((k) => k in CITIES);
    db().prepare(
      `INSERT INTO investor_profiles (user_id, org_name, investor_kind, thesis_en, thesis_ar, sectors_json, stages_json, cities_json, website, evidence, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
       ON CONFLICT(user_id) DO UPDATE SET org_name = excluded.org_name, investor_kind = excluded.investor_kind,
       thesis_en = excluded.thesis_en, thesis_ar = excluded.thesis_ar, sectors_json = excluded.sectors_json,
       stages_json = excluded.stages_json, cities_json = excluded.cities_json, website = excluded.website,
       evidence = excluded.evidence, status = 'pending', review_note = NULL`
    ).run(user.id, orgName, kind, thesisEn, thesisAr, JSON.stringify(sectors), JSON.stringify(stages), JSON.stringify(cities), website, evidence, nowIso());
    audit(user.id, "investor.apply", "user", user.id, orgName);
  });
  const investorOrg = formText(form, "org_name", 140);
  await tellAdmins("investor", { en: `investor verification for ${investorOrg}`, ar: `توثيق مستثمر: ${investorOrg}` }, "/admin/verification");
  back(`/${lang}/investors`, { applied: "1" });
}

export async function decideInvestorAction(form: FormData) {
  const lang = langOf(form);
  const admin = await requireRole(lang, "admin");
  const userId = Number(form.get("user_id"));
  const approved = form.get("decision") === "verify";
  const note = str(form, "note", 500, false) || null;
  const prof = db().prepare("SELECT org_name FROM investor_profiles WHERE user_id = ?").get(userId) as { org_name: string } | undefined;
  if (!prof) back(`/${lang}/admin/verification`, {});
  tx(() => {
    db().prepare("UPDATE investor_profiles SET status = ?, review_note = ?, verified_at = ? WHERE user_id = ?")
      .run(approved ? "verified" : "rejected", note, approved ? nowIso() : null, userId);
    if (approved) {
      db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'investor')").run(userId);
    } else {
      // A rejection also withdraws access granted by an earlier approval (portal, fundraising details, decks).
      db().prepare("DELETE FROM user_roles WHERE user_id = ? AND role = 'investor'").run(userId);
    }
    audit(admin.id, approved ? "investor.verify" : "investor.reject", "user", userId, note ?? undefined);
  });
  const contact = userContact(userId);
  if (contact) {
    await sendMail(contact.email, templates.investorVerified(contact.lang, { org: prof.org_name, approved, note }), "investor_verified");
    notifyUser(userId, {
      kind: "investor",
      titleEn: approved ? `Investor profile verified: ${prof.org_name}` : `Update on your investor verification`,
      titleAr: approved ? `تم توثيق ملف المستثمر: ${prof.org_name}` : `تحديث حول طلب توثيق المستثمر`,
      href: `/${contact.lang}/${approved ? "account/investor" : "investors"}`,
    });
  }
  back(`/${lang}/admin/verification`, { saved: "1" });
}

// ---------- cohorts & accelerator applications ----------
export async function applyCohortAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/programs?tab=cohorts`;
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("cohort-apply", 10, 24 * 3600_000);
    const cohortId = Number(form.get("cohort_id"));
    const cohort = db().prepare("SELECT id, status, deadline, title_en FROM cohorts WHERE id = ?").get(cohortId) as
      | { id: number; status: string; deadline: string; title_en: string } | undefined;
    if (!cohort || cohort.status !== "open" || cohort.deadline < new Date().toISOString().slice(0, 10)) throw new FormError("cohort_closed");
    const dup = db().prepare("SELECT 1 FROM cohort_applications WHERE cohort_id = ? AND user_id = ?").get(cohortId, user.id);
    if (dup) throw new FormError("cohort_dup");
    const startupIdRaw = Number(form.get("startup_id") ?? 0);
    let startupId: number | null = null;
    let startupName = str(form, "startup_name", 120, false);
    if (startupIdRaw > 0) {
      const cand = getStartupById(startupIdRaw);
      const owned = cand && canManageStartup(user, cand) ? { id: cand.id, name_en: cand.name_en } : undefined;
      if (owned) {
        startupId = owned.id;
        if (!startupName) startupName = owned.name_en;
      }
    }
    if (!startupName) throw new FormError("missing");
    const stage = oneOf(form, "stage", STAGES);
    const city = oneOf(form, "city", CITIES);
    const traction = str(form, "traction", 400, false) || null;
    const pitch = str(form, "pitch", 2000);
    const now = nowIso();
    const { lastInsertRowid } = db().prepare(
      `INSERT INTO cohort_applications (cohort_id, user_id, startup_id, startup_name, stage, city, traction, pitch, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'applied', ?, ?)`
    ).run(cohortId, user.id, startupId, startupName, stage, city, traction, pitch, now, now);
    audit(user.id, "cohort.apply", "cohort_application", Number(lastInsertRowid), cohort.title_en);
  });
  back(path, { cohort_applied: "1" });
}

export async function cohortApplicationStatusAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = Number(form.get("id"));
  const backRaw = String(form.get("back") ?? `/${lang}/admin/programs`);
  const safeBack = backRaw.startsWith(`/${lang}/`) ? backRaw : `/${lang}/admin/programs`;
  const status = oneOf(form, "status", COHORT_APP_STATUSES);
  const note = str(form, "note", 500, false) || null;
  const app = db().prepare(
    `SELECT ca.id, ca.user_id, ca.startup_name, c.partner_id, c.title_en, c.title_ar
     FROM cohort_applications ca JOIN cohorts c ON c.id = ca.cohort_id WHERE ca.id = ?`
  ).get(id) as { id: number; user_id: number; startup_name: string; partner_id: number | null; title_en: string; title_ar: string | null } | undefined;
  const isPartner = app?.partner_id ? !!db().prepare("SELECT 1 FROM partner_members WHERE partner_id = ? AND user_id = ?").get(app.partner_id, user.id) : false;
  if (!app || (!isPartner && !hasRole(user, "admin", "editor"))) back(safeBack, { error: "forbidden" });
  db().prepare("UPDATE cohort_applications SET status = ?, note = COALESCE(?, note), updated_at = ? WHERE id = ?").run(status, note, nowIso(), id);
  audit(user.id, `cohort_app.${status}`, "cohort_application", id);
  const contact = userContact(app.user_id);
  if (contact) {
    const cTitle = (contact.lang === "ar" ? app.title_ar : null) ?? app.title_en;
    await sendMail(contact.email, templates.cohortUpdated(contact.lang, { cohort: cTitle, startup: app.startup_name, status, note }), "cohort_update");
    notifyUser(app.user_id, {
      kind: "cohort",
      titleEn: `${app.title_en}: ${app.startup_name} is now ${status}`,
      titleAr: `${app.title_ar ?? app.title_en}: تم تحديث حالة ${app.startup_name}`,
      bodyEn: note ?? undefined,
      bodyAr: note ?? undefined,
      href: `/${contact.lang}/programs?tab=cohorts`,
    });
  }
  back(safeBack, { saved: "1" });
}

// ---------- admin programs CMS (mentors, media, cohorts) ----------
const cmsSlug = (s: string, prefix: string) => `${prefix}-${s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 36) || Date.now()}`;

export async function saveMentorAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const path = `/${lang}/admin/programs`;
  await guarded(form, path, () => {
    const id = str(form, "id", 60, false) || cmsSlug(str(form, "name_en", 100), "mnt");
    const nameEn = str(form, "name_en", 120);
    const nameAr = str(form, "name_ar", 120, false) || null;
    const roleEn = str(form, "role_en", 160);
    const roleAr = str(form, "role_ar", 160, false) || null;
    const expertise = oneOf(form, "expertise", MENTOR_EXPERTISE);
    const city = oneOf(form, "city", CITIES);
    const bioEn = str(form, "bio_en", 1000);
    const bioAr = str(form, "bio_ar", 1000, false) || null;
    const availEn = str(form, "availability_en", 80);
    const availAr = str(form, "availability_ar", 80, false) || null;
    const brandColor = /^#[0-9A-Fa-f]{6}$/.test(String(form.get("brand_color") ?? "")) ? String(form.get("brand_color")) : "#131313";
    const status = oneOf(form, "status", { vetted: 1, pending: 1, archived: 1 }, "vetted");
    const linkEmail = str(form, "link_email", 200, false).toLowerCase();
    let userId: number | null = null;
    if (linkEmail) {
      const u = db().prepare("SELECT id FROM users WHERE email = ?").get(linkEmail) as { id: number } | undefined;
      if (u) {
        userId = u.id;
        db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'mentor')").run(u.id);
      }
    }
    const initialsEn = nameEn.split(/\s+/).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "MX";
    const initialsAr = (nameAr || nameEn).split(/\s+/).map((w) => w[0] ?? "").slice(0, 2).join("") || initialsEn;
    db().prepare(
      `INSERT INTO mentors (id, user_id, name_en, name_ar, initials_en, initials_ar, role_en, role_ar, expertise, city, bio_en, bio_ar, availability_en, availability_ar, brand_color, status, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(id) DO UPDATE SET user_id = COALESCE(excluded.user_id, mentors.user_id), name_en = excluded.name_en,
       name_ar = excluded.name_ar, role_en = excluded.role_en, role_ar = excluded.role_ar, expertise = excluded.expertise,
       city = excluded.city, bio_en = excluded.bio_en, bio_ar = excluded.bio_ar, availability_en = excluded.availability_en,
       availability_ar = excluded.availability_ar, brand_color = excluded.brand_color, status = excluded.status, is_sample = 0`
    ).run(id, userId, nameEn, nameAr, initialsEn, initialsAr, roleEn, roleAr, expertise, city, bioEn, bioAr, availEn, availAr, brandColor, status, nowIso());
    audit(editor.id, "mentor.save", "mentor", id);
  });
  revalidatePath(`/${lang}/programs`);
  back(path, { saved: "1" });
}

/** Fields a mentor profile shares between the application, self-edit and admin forms. */
function mentorFields(form: FormData) {
  return {
    roleEn: str(form, "role_en", 160),
    roleAr: str(form, "role_ar", 160, false) || null,
    expertise: oneOf(form, "expertise", MENTOR_EXPERTISE),
    city: oneOf(form, "city", CITIES),
    bioEn: str(form, "bio_en", 1000),
    bioAr: str(form, "bio_ar", 1000, false) || null,
    availEn: str(form, "availability_en", 80),
    availAr: str(form, "availability_ar", 80, false) || null,
  };
}

/** A member applies to mentor. The profile stays hidden ("pending") until the team vets it. */
export async function applyMentorAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/programs/become-a-mentor`;
  await guarded(form, path, async () => {
    requireVerifiedEmail(user);
    await rateLimit("mentor-apply", 3, 24 * 3600_000);
    if (db().prepare("SELECT 1 FROM mentors WHERE user_id = ?").get(user.id)) throw new FormError("mentor_exists");
    const f = mentorFields(form);
    const evidence = str(form, "evidence", 800);
    const nameAr = str(form, "name_ar", 120, false) || null;
    const initialsEn = user.name.split(/\s+/).map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase() || "MX";
    const initialsAr = (nameAr || user.name).split(/\s+/).map((w) => w[0] ?? "").slice(0, 2).join("") || initialsEn;
    const id = cmsSlug(user.name, "mnt");
    db().prepare(
      `INSERT INTO mentors (id, user_id, name_en, name_ar, initials_en, initials_ar, role_en, role_ar, expertise, city, bio_en, bio_ar,
       availability_en, availability_ar, brand_color, status, is_sample, created_at, evidence)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '#131313', 'pending', 0, ?, ?)`
    ).run(id, user.id, user.name, nameAr, initialsEn, initialsAr, f.roleEn, f.roleAr, f.expertise, f.city, f.bioEn, f.bioAr, f.availEn, f.availAr, nowIso(), evidence);
    audit(user.id, "mentor.apply", "mentor", id);
  });
  await tellAdmins("mentor", { en: `a mentor application from ${user.name}`, ar: `طلب انضمام مرشد من ${user.name}` }, "/admin/programs");
  back(path, { sent: "1" });
}

/** A mentor keeps their own profile current. Name and vetting status stay with the team. */
export async function updateMyMentorAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const id = String(form.get("id") ?? "");
  const path = `/${lang}/account/mentor`;
  const m = db().prepare("SELECT user_id FROM mentors WHERE id = ?").get(id) as { user_id: number | null } | undefined;
  if (!m || (m.user_id !== user.id && !hasRole(user, "admin"))) back(path, { error: "mentor_forbidden" });
  await guarded(form, `${path}#profile-${id}`, () => {
    const f = mentorFields(form);
    db().prepare(
      `UPDATE mentors SET role_en = ?, role_ar = ?, expertise = ?, city = ?, bio_en = ?, bio_ar = ?, availability_en = ?, availability_ar = ? WHERE id = ?`
    ).run(f.roleEn, f.roleAr, f.expertise, f.city, f.bioEn, f.bioAr, f.availEn, f.availAr, id);
  });
  audit(user.id, "mentor.self_edit", "mentor", id);
  revalidatePath(`/${lang}/programs`);
  back(path, { saved: "1" });
}

export async function mentorStatusAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = String(form.get("id") ?? "");
  const status = oneOf(form, "status", { vetted: 1, pending: 1, archived: 1 });
  const note = str(form, "note", 500, false) || null;
  const before = db().prepare("SELECT status, user_id FROM mentors WHERE id = ?").get(id) as { status: string; user_id: number | null } | undefined;
  if (!before) back(`/${lang}/admin/programs`, {});
  db().prepare("UPDATE mentors SET status = ?, review_note = COALESCE(?, review_note) WHERE id = ?").run(status, note, id);
  audit(editor.id, `mentor.${status}`, "mentor", id, note ?? undefined);
  // An application decided: the applicant gets the mentor role (if approved) and hears back either way.
  if (before.status === "pending" && before.user_id && status !== "pending") {
    const approved = status === "vetted";
    if (approved) db().prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'mentor')").run(before.user_id);
    const who = userContact(before.user_id);
    if (who) {
      await sendMail(who.email, templates.mentorApplication(who.lang, { approved, note }), "mentor_application");
      notifyUser(before.user_id, {
        kind: "mentorship",
        titleEn: approved ? "You're now a Mixlat mentor" : "About your mentor application",
        titleAr: approved ? "أصبحت مرشدًا على ميكسلات" : "بخصوص طلبك لتصبح مرشدًا",
        bodyEn: note ?? undefined,
        bodyAr: note ?? undefined,
        href: `/${who.lang}/${approved ? "account/mentor" : "programs/become-a-mentor"}`,
      });
    }
  }
  revalidatePath(`/${lang}/programs`);
  back(`/${lang}/admin/programs`, { saved: "1" });
}

export async function saveMediaItemAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const path = `/${lang}/admin/programs`;
  await guarded(form, path, () => {
    const titleEn = str(form, "title_en", 160);
    const id = str(form, "id", 60, false) || cmsSlug(titleEn, "med");
    const kind = str(form, "kind", 40, false) || "report";
    const kindEn = str(form, "kind_en", 80);
    const kindAr = str(form, "kind_ar", 80, false) || null;
    const titleAr = str(form, "title_ar", 160, false) || null;
    const summaryEn = str(form, "summary_en", 1000);
    const summaryAr = str(form, "summary_ar", 1000, false) || null;
    const guestEn = str(form, "guest_en", 140);
    const guestAr = str(form, "guest_ar", 140, false) || null;
    const durationEn = str(form, "duration_en", 60);
    const durationAr = str(form, "duration_ar", 60, false) || null;
    const coverImage = str(form, "cover_image", 300, false) || "/images/mixlat_hub_architecture_1796931697258.webp";
    const url = safeUrl(str(form, "url", 300, false)) || null;
    const sponsored = form.get("sponsored") === "on" ? 1 : 0;
    const status = oneOf(form, "status", { published: 1, draft: 1 }, "published");
    const pub = str(form, "published_at", 20, false) || nowIso().slice(0, 10);
    db().prepare(
      `INSERT INTO media_items (id, kind, kind_en, kind_ar, title_en, title_ar, summary_en, summary_ar, guest_en, guest_ar, duration_en, duration_ar, cover_image, url, sponsored, status, is_sample, published_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(id) DO UPDATE SET kind_en = excluded.kind_en, kind_ar = excluded.kind_ar, title_en = excluded.title_en,
       title_ar = excluded.title_ar, summary_en = excluded.summary_en, summary_ar = excluded.summary_ar, guest_en = excluded.guest_en,
       guest_ar = excluded.guest_ar, duration_en = excluded.duration_en, duration_ar = excluded.duration_ar, cover_image = excluded.cover_image,
       url = excluded.url, sponsored = excluded.sponsored, status = excluded.status, is_sample = 0, published_at = excluded.published_at`
    ).run(id, kind, kindEn, kindAr, titleEn, titleAr, summaryEn, summaryAr, guestEn, guestAr, durationEn, durationAr, coverImage, url, sponsored, status, pub, nowIso());
    audit(editor.id, "media_item.save", "media_item", id);
  });
  revalidatePath(`/${lang}/programs`);
  back(path, { saved: "1" });
}

export async function mediaItemStatusAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = String(form.get("id") ?? "");
  const status = oneOf(form, "status", { published: 1, draft: 1 });
  db().prepare("UPDATE media_items SET status = ? WHERE id = ?").run(status, id);
  audit(editor.id, `media_item.${status}`, "media_item", id);
  revalidatePath(`/${lang}/programs`);
  back(`/${lang}/admin/programs`, { saved: "1" });
}

export async function saveCohortAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const path = `/${lang}/admin/programs`;
  await guarded(form, path, () => {
    const titleEn = str(form, "title_en", 160);
    const titleAr = str(form, "title_ar", 160, false) || null;
    const summaryEn = str(form, "summary_en", 1200);
    const summaryAr = str(form, "summary_ar", 1200, false) || null;
    const city = oneOf(form, "city", CITIES);
    const stage = oneOf(form, "stage", STAGES);
    const deadline = str(form, "deadline", 20);
    const startsAt = str(form, "starts_at", 20, false) || null;
    const partnerIdRaw = Number(form.get("partner_id") ?? 0);
    const partnerId = partnerIdRaw > 0 ? partnerIdRaw : null;
    const status = oneOf(form, "status", { open: 1, closed: 1 }, "open");
    const slug = cmsSlug(titleEn, "cohort");
    const { lastInsertRowid } = db().prepare(
      `INSERT INTO cohorts (slug, partner_id, title_en, title_ar, summary_en, summary_ar, city, stage, deadline, starts_at, status, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(slug, partnerId, titleEn, titleAr, summaryEn, summaryAr, city, stage, deadline, startsAt, status, nowIso());
    audit(editor.id, "cohort.create", "cohort", Number(lastInsertRowid), slug);
  });
  revalidatePath(`/${lang}/programs`);
  back(path, { saved: "1" });
}

/** A partner proposes a cohort or programme it runs. It stays hidden ("pending") until an admin opens it. */
export async function proposeCohortAction(form: FormData) {
  const lang = langOf(form);
  const user = await requireUser(lang);
  const path = `/${lang}/account/partner`;
  const partnerId = Number(form.get("partner_id"));
  const member = user.roles.includes("partner") &&
    !!db().prepare("SELECT 1 FROM partner_members WHERE partner_id = ? AND user_id = ?").get(partnerId, user.id);
  if (!member) back(path, { error: "forbidden" });
  await guarded(form, `${path}#cohort-${partnerId}`, async () => {
    requireVerifiedEmail(user);
    await rateLimit("cohort-propose", 5, 24 * 3600_000);
    const titleEn = str(form, "title_en", 160);
    const deadline = str(form, "deadline", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < new Date().toISOString().slice(0, 10)) throw new FormError("deadline");
    const startsAt = str(form, "starts_at", 10, false) || null;
    const { lastInsertRowid } = db().prepare(
      `INSERT INTO cohorts (slug, partner_id, title_en, title_ar, summary_en, summary_ar, city, stage, deadline, starts_at, status, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`
    ).run(cmsSlug(titleEn, "cohort"), partnerId, titleEn, str(form, "title_ar", 160, false) || null, str(form, "summary_en", 1200),
      str(form, "summary_ar", 1200, false) || null, oneOf(form, "city", CITIES), oneOf(form, "stage", STAGES), deadline, startsAt, nowIso());
    audit(user.id, "cohort.propose", "cohort", Number(lastInsertRowid), String(partnerId));
  });
  const cohortTitle = formText(form, "title_en", 160);
  await tellAdmins("cohort", { en: `a programme cohort to approve: ${cohortTitle}`, ar: `دفعة برنامج بانتظار الموافقة: ${cohortTitle}` }, "/admin/programs");
  back(`${path}#cohort-${partnerId}`, { cohort: "1" });
}

export async function cohortStatusAction(form: FormData) {
  const lang = langOf(form);
  const editor = await requireRole(lang, "admin", "editor");
  const id = Number(form.get("id"));
  const status = oneOf(form, "status", { open: 1, closed: 1 });
  db().prepare("UPDATE cohorts SET status = ? WHERE id = ?").run(status, id);
  audit(editor.id, `cohort.${status}`, "cohort", id);
  revalidatePath(`/${lang}/programs`);
  back(`/${lang}/admin/programs`, { saved: "1" });
}
