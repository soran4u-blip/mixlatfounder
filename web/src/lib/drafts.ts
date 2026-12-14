import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "./db";

/**
 * When the server rejects a form, keep what the person typed so the page can refill it
 * (WebAIM, Mass.gov and web.dev form guidance: never make people retype their input).
 * Drafts live in the database for 10 minutes, are tied to one form path, and are deleted
 * when read. Passwords and internal fields are never stored.
 */
const COOKIE = "mixlat_draft";
const TTL_MS = 10 * 60_000;
const MAX_BYTES = 32_000;
const SKIP = new Set(["password", "current_password", "lang", "company_website", "confirm"]);

export type Draft = { token: string; values: Record<string, string> };

export async function saveDraft(path: string, form: FormData) {
  const values: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string" || key.startsWith("$") || SKIP.has(key)) continue;
    values[key] = value;
  }
  const json = JSON.stringify(values);
  if (Buffer.byteLength(json) > MAX_BYTES) return;
  const token = randomBytes(16).toString("hex");
  const cutoff = new Date(Date.now() - TTL_MS).toISOString();
  db().prepare("DELETE FROM form_drafts WHERE created_at < ?").run(cutoff);
  db().prepare("INSERT INTO form_drafts (token, path, data, created_at) VALUES (?, ?, ?, ?)").run(token, path, json, new Date().toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: TTL_MS / 1000, secure: process.env.NODE_ENV === "production" });
}

/** Returns (and deletes) the draft saved for this form path, if any. */
export async function takeDraft(path: string): Promise<Draft | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{32}$/.test(token)) return null;
  const cutoff = new Date(Date.now() - TTL_MS).toISOString();
  const row = db()
    .prepare("SELECT data FROM form_drafts WHERE token = ? AND path = ? AND created_at >= ?")
    .get(token, path, cutoff) as { data: string } | undefined;
  if (!row) return null;
  db().prepare("DELETE FROM form_drafts WHERE token = ?").run(token);
  try {
    return { token, values: JSON.parse(row.data) as Record<string, string> };
  } catch {
    return null;
  }
}
