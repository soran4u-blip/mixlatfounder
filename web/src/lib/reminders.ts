import "server-only";
import { db, nowIso } from "./db";
import { formatDate, isLocale, type Locale } from "./i18n";
import { sendMail, sendWebhookNotification, templates, whatsappWebhookConfigured } from "./mail";

/** Emails everyone who opted in and has not been reminded yet. Used by the admin button and the cron route. */
export async function sendEventReminders(eventId: number): Promise<number> {
  const ev = db().prepare("SELECT title_en, title_ar, venue, starts_at FROM events WHERE id = ?").get(eventId) as
    { title_en: string; title_ar: string | null; venue: string; starts_at: string } | undefined;
  if (!ev) return 0;
  const regs = db()
    .prepare("SELECT r.id, r.email, r.ticket_code, r.lang, u.phone FROM event_registrations r LEFT JOIN users u ON u.id = r.user_id WHERE event_id = ? AND remind = 1 AND reminded_at IS NULL")
    .all(eventId) as { id: number; email: string; ticket_code: string; lang: string | null }[];
  for (const r of regs as { id: number; email: string; ticket_code: string; lang: string | null; phone: string | null }[]) {
    const l: Locale = r.lang && isLocale(r.lang) ? r.lang : "en";
    await sendMail(r.email, templates.reminder(l, {
      title: (l === "ar" ? ev.title_ar : null) ?? ev.title_en, venue: ev.venue, code: r.ticket_code,
      when: formatDate(ev.starts_at, l, { dateStyle: "full", timeStyle: "short" }),
    }), "reminder");
    if (r.phone && whatsappWebhookConfigured()) {
      const msg = templates.reminder(l, { title: (l === "ar" ? ev.title_ar : null) ?? ev.title_en, venue: ev.venue, code: r.ticket_code, when: formatDate(ev.starts_at, l, { dateStyle: "full", timeStyle: "short" }) });
      await sendWebhookNotification(r.phone, msg.subject, msg.body, "reminder");
    }
    db().prepare("UPDATE event_registrations SET reminded_at = ? WHERE id = ?").run(nowIso(), r.id);
  }
  return regs.length;
}

/** Events starting within the next `hours` hours (Baghdad local time) — used by the scheduled reminder route. */
export function eventsStartingSoon(hours = 24): number[] {
  const baghdad = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 19);
  const now = new Date();
  return (db()
    .prepare("SELECT id FROM events WHERE status = 'published' AND starts_at > ? AND starts_at <= ?")
    .all(baghdad(now), baghdad(new Date(now.getTime() + hours * 3600_000))) as { id: number }[]).map((r) => r.id);
}
