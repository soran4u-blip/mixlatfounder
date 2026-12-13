import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { db, nowIso } from "./db";
import type { Locale } from "./i18n";

const COOKIE = "mixlat_session";
const SESSION_DAYS = 30;

export type CurrentUser = {
  id: number;
  email: string;
  email_verified_at: string | null;
  name: string;
  city: string | null;
  headline: string | null;
  bio: string | null;
  phone: string | null;
  locale: string;
  visibility: string;
  skills: string | null;
  cv_url: string | null;
  open_to_work: number;
  roles: string[];
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  db()
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?)")
    .run(hashToken(token), userId, expires.toISOString(), nowIso(), ua);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  store.delete(COOKIE);
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      `SELECT u.id, u.email, u.name, u.city, u.headline, u.bio, u.phone, u.locale, u.visibility, u.skills, u.cv_url, u.open_to_work, u.email_verified_at, u.disabled_at, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
    )
    .get(hashToken(token)) as (Omit<CurrentUser, "roles"> & { expires_at: string; disabled_at: string | null }) | undefined;
  // Suspended accounts are treated as signed out everywhere, even with a session that was still open.
  if (!row || row.expires_at < nowIso() || row.disabled_at) return null;
  const roles = (
    db().prepare("SELECT role FROM user_roles WHERE user_id = ?").all(row.id) as { role: string }[]
  ).map((r) => r.role);
  const { expires_at: _ignored, disabled_at: _disabled, ...user } = row;
  void _ignored;
  void _disabled;
  return { ...user, roles };
}

export async function requireUser(lang: Locale): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    // Come back to the page that was asked for once signed in (set by proxy.ts; only same-site paths).
    const asked = (await headers()).get("x-mixlat-path") ?? "";
    const next = asked.startsWith(`/${lang}/`) && !asked.startsWith(`/${lang}/login`) ? asked : "";
    redirect(`/${lang}/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }
  return user;
}

export async function requireRole(lang: Locale, ...roles: string[]): Promise<CurrentUser> {
  const user = await requireUser(lang);
  if (!roles.some((r) => user.roles.includes(r))) redirect(`/${lang}/account?error=no_access`);
  return user;
}

export function hasRole(user: CurrentUser | null, ...roles: string[]) {
  return !!user && roles.some((r) => user.roles.includes(r));
}

export function audit(actorId: number | null, action: string, targetType: string, targetId?: string | number | null, detail?: string) {
  db()
    .prepare("INSERT INTO audit_log (actor_id, action, target_type, target_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(actorId, action, targetType, targetId == null ? null : String(targetId), detail ?? null, nowIso());
}

export const hashSecret = hashToken;

/** Hash of the current browser's session token, to mark "this device" and keep it when signing out others. */
export async function currentSessionHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? hashToken(token) : null;
}

/** One-time secret for links (password reset, team invite). Only the hash is stored. */
export function newLinkSecret() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashToken(token) };
}
