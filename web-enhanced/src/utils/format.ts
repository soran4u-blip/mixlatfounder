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

export function daysUntilDeadline(deadlineIso: string): number {
  const now = new Date("2026-12-10T12:00:00");
  const target = new Date(deadlineIso);
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function buildIcsFile(params: {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string;
}): string {
  const fmt = (iso: string) =>
    iso.replace(/[-:]/g, "").split(".")[0].slice(0, 15) + "Z";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mixlat//Ecosystem Events//EN",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(params.startsAt)}`,
    `DTEND:${fmt(params.endsAt)}`,
    `SUMMARY:${params.title}`,
    `DESCRIPTION:${params.description.replace(/\n/g, " ")}`,
    `LOCATION:${params.location}`,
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
