import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, formatNumber, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { cancelEventAction, checkInAction, sendRemindersAction, updateEventAction } from "@/lib/actions";
import { CITIES, EVENT_FORMATS, EVENT_TYPES } from "@/lib/taxonomy";
import { Field, Select, TextArea } from "@/components/form-bits";
import type { EventRow } from "@/lib/data";
import { hoursUntil, MANUAL_REMINDER_HOURS } from "@/lib/reminders";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";
import { QrScanner } from "@/components/qr-scanner";

type Reg = { id: number; name: string; email: string; ticket_code: string; checked_in_at: string | null; created_at: string };

export default async function AdminEventDetail({ params, searchParams }: PageProps<"/[lang]/admin/events/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const me = await requireRole(lang, "admin", "organizer");
  const ev = db().prepare("SELECT * FROM events WHERE id = ?").get(Number(id)) as (Omit<EventRow, "registered"> & { review_note: string | null }) | undefined;
  // Organisers only see attendees of their own events.
  if (!ev || (!hasRole(me, "admin") && ev.organizer_id !== me.id)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const regs = db()
    .prepare("SELECT id, name, email, ticket_code, checked_in_at, created_at FROM event_registrations WHERE event_id = ? ORDER BY created_at")
    .all(ev.id) as Reg[];
  const checked = regs.filter((r) => r.checked_in_at).length;
  const result = first(sp.checkin);
  const tooEarly = hoursUntil(ev.starts_at) > MANUAL_REMINDER_HOURS;
  const regId = Number(first(sp.reg) ?? 0);
  const who = regId ? regs.find((r) => r.id === regId) : undefined;
  const error = formMessage(first(sp.error), lang);
  const pendingReminders = (db().prepare("SELECT COUNT(*) AS n FROM event_registrations WHERE event_id = ? AND remind = 1 AND reminded_at IS NULL").get(ev.id) as { n: number }).n;

  return (
    <div className="flex flex-col gap-lg">
      <div className="flex flex-wrap items-end justify-between gap-base">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-teal">{pick(ev, "title", lang)}</h1>
          <p className="text-body-md text-on-surface-subtle">
            {formatDate(ev.starts_at, lang)} · {formatNumber(regs.length, lang)} / {formatNumber(ev.capacity, lang)} · {t.admin.checkedIn}: {formatNumber(checked, lang)}
          </p>
        </div>
        <a href={`/api/v1/admin/events/${ev.id}/attendees.csv`} className="btn-ghost"><Download className="size-4" aria-hidden /> CSV</a>
      </div>

      {ev.status === "cancelled" && <Notice kind="warning">{statusLabel("cancelled", lang)}{ev.review_note ? ` — ${ev.review_note}` : ""}</Notice>}
      {first(sp.cancelled) && <Notice kind="success">{t.eventEdit.cancelledDone} {formatNumber(Number(first(sp.cancelled)), lang)}</Notice>}
      {first(sp.edited) && <Notice kind="success">{first(sp.edited) === "notified" ? t.eventEdit.savedNotified : t.account.saved}</Notice>}

      <form action={checkInAction} className="card grid gap-sm sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="sm:col-span-2"><QrScanner labels={t.scan} /></div>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="event_id" value={ev.id} />
        <div className="flex-1">
          <label htmlFor="code" className="label">{t.admin.ticketCode}</label>
          <input id="code" name="code" required autoFocus autoComplete="off" className="field font-mono uppercase tracking-widest" dir="ltr" />
        </div>
        <button className="btn-teal h-11">{t.admin.checkIn}</button>
      </form>
      <form action={sendRemindersAction} className="card flex flex-col gap-sm sm:flex-row sm:items-center">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="event_id" value={ev.id} />
        <div className="flex-1">
          <p className="font-headline text-label-lg">{t.mail.remindersNote} {formatNumber(pendingReminders, lang)}</p>
          <p className="text-label-md text-on-surface-subtle">{tooEarly ? formMessage("remind_early", lang) : t.mail.remindersAuto}</p>
        </div>
        <button className="btn-ghost" disabled={pendingReminders === 0 || tooEarly}>{t.mail.remindersBtn}</button>
      </form>
      {first(sp.reminded) && <Notice kind="success">{t.mail.reminded} {formatNumber(Number(first(sp.reminded)), lang)}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {result === "ok" && <Notice kind="success">{t.admin.checkinOk}{who && <> — <strong>{who.name}</strong></>}</Notice>}
      {result === "dup" && <Notice kind="warning">{t.admin.checkinDup}{who && <> — <strong>{who.name}</strong></>}</Notice>}
      {result === "missing" && <Notice kind="error">{t.admin.checkinMissing}</Notice>}

      {ev.status !== "cancelled" && (
        <details id="edit" className="card scroll-mt-24" open={!!error && !result}>
          <summary className="cursor-pointer font-headline text-title-md">{t.eventEdit.edit}</summary>
          <form action={updateEventAction} className="mt-base grid gap-base sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="event_id" value={ev.id} />
            <Field label={t.opportunities.titleEn} name="title_en" defaultValue={ev.title_en} required dir="ltr" />
            <Field label={t.opportunities.titleAr} name="title_ar" defaultValue={ev.title_ar} dir="rtl" />
            <TextArea label={`${t.events.summary} (EN)`} name="summary_en" defaultValue={ev.summary_en} required dir="ltr" rows={3} />
            <TextArea label={`${t.events.summary} (AR)`} name="summary_ar" defaultValue={ev.summary_ar ?? ""} dir="rtl" rows={3} />
            <Select label={t.events.type} name="type" defaultValue={ev.type} options={EVENT_TYPES} lang={lang} required />
            <Select label={t.events.format} name="format" defaultValue={ev.format} options={EVENT_FORMATS} lang={lang} required />
            <Select label={t.common.city} name="city" defaultValue={ev.city} options={CITIES} lang={lang} required />
            <Field label={t.events.venue} name="venue" defaultValue={ev.venue} required />
            <Field label={t.admin.startsAt} name="starts_at" defaultValue={ev.starts_at.slice(0, 16)} type="datetime-local" required />
            <Field label={t.admin.endsAt} name="ends_at" defaultValue={ev.ends_at.slice(0, 16)} type="datetime-local" required />
            <Field label={t.events.capacity} name="capacity" type="number" required defaultValue={ev.capacity} />
            <p className="self-end text-label-md text-on-surface-subtle">{t.eventEdit.notifyNote}</p>
            <div className="sm:col-span-2"><button className="btn-primary">{t.common.save}</button></div>
          </form>
        </details>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-body-md">
          <thead className="bg-surface-subtle text-label-md text-on-surface-subtle">
            <tr>
              <th className="p-md text-start">{t.common.name}</th>
              <th className="p-md text-start">{t.common.email}</th>
              <th className="p-md text-start">{t.admin.ticketCode}</th>
              <th className="p-md text-start">{t.common.status}</th>
            </tr>
          </thead>
          <tbody>
            {regs.length === 0 && (
              <tr className="border-t border-outline"><td colSpan={4} className="p-lg text-center text-on-surface-subtle">{t.mail.noRegs}</td></tr>
            )}
            {regs.map((r) => (
              <tr key={r.id} className="border-t border-outline">
                <td className="p-md">{r.name}</td>
                <td className="p-md" dir="ltr">{r.email}</td>
                <td className="p-md font-mono" dir="ltr">{r.ticket_code}</td>
                <td className="p-md">{r.checked_in_at ? `✓ ${formatDate(r.checked_in_at, lang, { timeStyle: "short" })}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ev.status !== "cancelled" && (
        <section id="cancel" className="card scroll-mt-24 border-error/40">
          <h2 className="font-headline text-title-md text-error">{t.eventEdit.cancel}</h2>
          <p className="mt-xs text-body-md text-on-surface-muted">{t.eventEdit.cancelNote}</p>
          <form action={cancelEventAction} className="mt-base flex flex-col gap-sm">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="event_id" value={ev.id} />
            <label htmlFor="cancel-note" className="label">{t.eventEdit.cancelMessage}</label>
            <textarea id="cancel-note" name="note" rows={2} maxLength={500} className="field" />
            <label className="flex items-center gap-sm text-body-md">
              <input type="checkbox" name="confirm" className="size-5 accent-error" required /> {t.eventEdit.confirm}
            </label>
            <button className="btn self-start border border-error text-error">{t.eventEdit.cancel}</button>
          </form>
        </section>
      )}
    </div>
  );
}
