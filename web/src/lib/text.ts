/** Text helpers safe to use on both server and client. */

/** Normalise Arabic letter variants so searches match regardless of hamza / ta marbuta (plan §7.1). */
export function normalizeArabic(s: string) {
  return s
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .trim();
}
