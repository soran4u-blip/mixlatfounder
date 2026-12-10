import { getEvent } from "@/lib/data";

// Event times are stored as Baghdad local time (UTC+3, no daylight saving).
const utc = (local: string) =>
  new Date(`${local}+03:00`).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// RFC 5545 text escaping and 75-octet line folding.
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const enc = new TextEncoder();
const fold = (line: string) => {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = ""; }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
};

export async function GET(req: Request, ctx: RouteContext<"/api/v1/events/[slug]/calendar.ics">) {
  const { slug } = await ctx.params;
  const e = getEvent(slug);
  if (!e || e.status !== "published") return new Response("Not found", { status: 404 });
  const lang = new URL(req.url).searchParams.get("lang") === "ar" ? "ar" : "en";
  const title = (lang === "ar" ? e.title_ar : null) ?? e.title_en;
  const summary = (lang === "ar" ? e.summary_ar : null) ?? e.summary_en;
  const url = new URL(`/${lang}/events/${e.slug}`, req.url).toString();
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mixlat//Events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:event-${e.id}@mixlat`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART:${utc(e.starts_at)}`,
    `DTEND:${utc(e.ends_at)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(`${summary}\n\n${url}`)}`,
    `LOCATION:${esc(e.venue)}`,
    `URL:${url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n");
  return new Response(ics + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${e.slug}.ics"`,
    },
  });
}
