import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, formatNumber, getDictionary, isLocale, pick } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { checkInAction, sendRemindersAction } from "@/lib/actions";
import { first } from "@/lib/form-messages";
import { Notice } from "@/components/ui";
import { QrScanner } from "@/components/qr-scanner";

type Reg = { id: number; name: string; email: string; ticket_code: string; checked_in_at: string | null; created_at: string };

export default async function AdminEventDetail({ params, searchParams }: PageProps<"/[lang]/admin/events/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const me = await requireRole(lang, "admin", "organizer");
  const ev = db().prepare("SELECT * FROM events WHERE id = ?").get(Number(id)) as
    | { id: number; title_en: string; title_ar: string | null; starts_at: string; capacity: number; organizer_id: number | null } | undefined;
  // Organisers only see attendees of their own events.
  if (!ev || (!hasRole(me, "admin") && ev.organizer_id !== me.id)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const regs = db()
    .prepare("SELECT id, name, email, ticket_code, checked_in_at, created_at FROM event_registrations WHERE event_id = ? ORDER BY created_at")
    .all(ev.id) as Reg[];
  const checked = regs.filter((r) => r.checked_in_at).length;
  const result = first(sp.checkin);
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
          <p className="text-label-md text-on-surface-subtle">{t.mail.remindersAuto}</p>
        </div>
        <button className="btn-ghost" disabled={pendingReminders === 0}>{t.mail.remindersBtn}</button>
      </form>
      {first(sp.reminded) && <Notice kind="success">{t.mail.reminded} {formatNumber(Number(first(sp.reminded)), lang)}</Notice>}
      {result === "ok" && <Notice kind="success">{t.admin.checkinOk}</Notice>}
      {result === "dup" && <Notice kind="warning">{t.admin.checkinDup}</Notice>}
      {result === "missing" && <Notice kind="error">{t.admin.checkinMissing}</Notice>}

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
    </div>
  );
}
