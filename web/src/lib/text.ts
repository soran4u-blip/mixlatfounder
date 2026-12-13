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

/**
 * A same-site return path in the page's language: "/en/events" read on the Arabic login page becomes "/ar/events".
 * Anything that is not a path on this site (other hosts, "//evil", missing language) gives "".
 */
export function localNext(next: string | null | undefined, lang: "en" | "ar"): string {
  if (!next || !/^\/(en|ar)(\/|$)/.test(next) || next.startsWith("//")) return "";
  return `/${lang}${next.slice(3)}`;
}
