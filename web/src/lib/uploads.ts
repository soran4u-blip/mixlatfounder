import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/**
 * Private file storage on local disk, outside /public so nothing is served without a permission check.
 * Plan §7 calls for S3-compatible storage with signed URLs in production: swap these three functions.
 */
const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.MIXLAT_UPLOAD_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data", "uploads"));
export const MAX_DECK_BYTES = 10 * 1024 * 1024;

/** Accept only real PDFs without embedded scripts or launch actions (a basic screen, not a virus scan). */
export function checkPdf(buf: Buffer): "ok" | "type" | "size" | "unsafe" {
  if (buf.length > MAX_DECK_BYTES) return "size";
  if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") return "type";
  const text = buf.toString("latin1");
  if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia)\b/.test(text)) return "unsafe";
  return "ok";
}

export async function saveFile(folder: string, buf: Buffer, ext: string) {
  const name = `${randomBytes(16).toString("hex")}.${ext}`;
  const dir = path.join(/* turbopackIgnore: true */ ROOT, folder);
  await fs.mkdir(/* turbopackIgnore: true */ dir, { recursive: true });
  await fs.writeFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ dir, name), buf, { mode: 0o600 });
  return `${folder}/${name}`;
}

/** Resolve a stored key safely (no path traversal) and read it. */
export async function readFile(key: string) {
  const full = path.resolve(/* turbopackIgnore: true */ ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("bad key");
  return fs.readFile(/* turbopackIgnore: true */ full);
}

export async function deleteFile(key: string | null | undefined) {
  if (!key) return;
  const full = path.resolve(/* turbopackIgnore: true */ ROOT, key);
  if (full.startsWith(ROOT + path.sep)) await fs.rm(/* turbopackIgnore: true */ full, { force: true });
}
