import type { Locale } from "../types/mixlat";

export function formatLocalizedDate(
  iso: string,
  lang: Locale,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-IQ" : "en-GB", options).format(date);
}

export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export function formatPluralCount(n: number, lang: Locale, forms: PluralForms): string {
  const num = new Intl.NumberFormat(lang === "ar" ? "ar-IQ" : "en-US").format(n);
  const rule = new Intl.PluralRules(lang === "ar" ? "ar" : "en").select(n);
  return (forms[rule] ?? forms.other).replace("{n}", num);
}

/** Normalise Arabic letter variants so searches match regardless of hamza / ta marbuta / alef maqsura. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase();
}

/** Today's date (YYYY-MM-DD) in the visitor's own time zone. */
export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Local "YYYY-MM-DD HH:MM" stamp for audit and outbox entries. */
export function nowStamp(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${todayIso(now)} ${p(now.getHours())}:${p(now.getMinutes())}`;
}

/** Whole days from today to the deadline date: 0 = closes today, negative = closed. */
export function daysUntilDeadline(deadlineIso: string): number {
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  return Math.round((day(deadlineIso.slice(0, 10)) - day(todayIso())) / 86_400_000);
}

/** Open = published and the deadline has not passed (closed listings archive themselves, plan §4.6). */
export function isOpenOpportunity(o: { status: string; deadline: string }): boolean {
  return o.status === "published" && daysUntilDeadline(o.deadline) >= 0;
}

/** Event times are stored as Baghdad wall-clock time (UTC+3, no daylight saving). */
const BAGHDAD_OFFSET_HOURS = 3;
export function eventInstant(localIso: string): Date {
  return /[zZ]|[+-]\d\d:?\d\d$/.test(localIso) ? new Date(localIso) : new Date(`${localIso.slice(0, 19)}+0${BAGHDAD_OFFSET_HOURS}:00`);
}

export function isUpcomingEvent(e: { startsAt: string }): boolean {
  return eventInstant(e.startsAt).getTime() >= Date.now();
}

export function buildIcsFile(params: {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string;
}): string {
  // Convert Baghdad local time to real UTC before adding the "Z" marker.
  const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  // RFC 5545 text escaping.
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const uid = `${utc(eventInstant(params.startsAt))}-${params.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}@mixlat`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mixlat//Ecosystem Events//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(eventInstant(params.startsAt))}`,
    `DTEND:${utc(eventInstant(params.endsAt))}`,
    `SUMMARY:${esc(params.title)}`,
    `DESCRIPTION:${esc(params.description)}`,
    `LOCATION:${esc(params.location)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadIcs(filename: string, content: string): void {
  downloadTextFile(filename, content, "text/calendar;charset=utf-8");
}

/** Deterministic 9x9 matrix seeded from ticket code for crisp SVG QR pass rendering. */
export function buildTicketMatrix(code: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 9;
  const grid: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= size - 3;
      const inBottomLeft = r >= size - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) {
        const lr = r >= size - 3 ? r - (size - 3) : r;
        const lc = c >= size - 3 ? c - (size - 3) : c;
        row.push(!(lr === 1 && lc === 1));
      } else {
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        row.push((hash >>> 0) % 2 === 0);
      }
    }
    grid.push(row);
  }
  return grid;
}
