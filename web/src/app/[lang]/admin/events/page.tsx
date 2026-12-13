import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, formatNumber, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { createEventAction, reviewEventAction } from "@/lib/actions";
import { allEvents } from "@/lib/data";
import { CITIES, EVENT_FORMATS, EVENT_TYPES } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice } from "@/components/ui";
import { Field, Select, TextArea } from "@/components/form-bits";

export default async function AdminEvents({ params, searchParams }: PageProps<"/[lang]/admin/events">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const me = await requireRole(lang, "admin", "organizer");
  const isAdmin = hasRole(me, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  // Organisers see their own events; admins see all, with the approval queue on top.
  const events = allEvents().filter((e) => isAdmin || e.organizer_id === me.id);
  const pending = events.filter((e) => e.status === "pending");
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/admin/events`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.events}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {isAdmin && pending.length > 0 && (
        <section className="flex flex-col gap-base">
          <h2 className="font-headline text-headline-md">{t.erev.queue}</h2>
          {pending.map((e) => (
            <div key={e.id} className="card flex flex-col gap-sm">
              <p className="font-headline text-title-md">{pick(e, "title", lang)}</p>
              <p className="text-body-md text-on-surface-subtle">{formatDate(e.starts_at, lang, { dateStyle: "medium", timeStyle: "short" })} · {e.venue}</p>
              <p className="text-body-md text-on-surface-muted">{pick(e, "summary", lang)}</p>
              <form action={reviewEventAction} className="flex flex-col gap-sm sm:flex-row sm:items-end">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="event_id" value={e.id} />
                <div className="flex-1">
                  <label htmlFor={`en-${e.id}`} className="label">{t.erev.note}</label>
                  <input id={`en-${e.id}`} name="note" className="field" maxLength={500} />
                </div>
                <button name="decision" value="approve" className="btn-primary">{t.erev.approve}</button>
                <button name="decision" value="reject" className="btn border border-error text-error">{t.erev.reject}</button>
              </form>
            </div>
          ))}
        </section>
      )}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-body-md">
          <thead className="bg-surface-subtle text-label-md text-on-surface-subtle">
            <tr>
              <th className="p-md text-start">{t.events.title}</th>
              <th className="p-md text-start">{t.events.when}</th>
              <th className="p-md text-start">{t.events.capacity}</th>
              <th className="p-md text-start">{t.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-outline">
                <td className="p-md font-headline">
                  {pick(e, "title", lang)}
                  {e.status !== "published" && <span className="chip ms-sm align-middle font-body">{e.status === "pending" ? t.erev.pending : e.status === "rejected" ? t.erev.rejected : statusLabel(e.status, lang)}</span>}
                </td>
                <td className="p-md">{formatDate(e.starts_at, lang)}</td>
                <td className="p-md tabular-nums">{formatNumber(e.registered, lang)} / {formatNumber(e.capacity, lang)}</td>
                <td className="p-md"><Link href={`/${lang}/admin/events/${e.id}`} className="btn-ghost py-xs">{t.admin.manage}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="card">
        <h2 className="section-title">{t.admin.newEvent}</h2>
        {!isAdmin && <p className="mt-xs text-body-md text-on-surface-muted">{t.erev.pendingNote}</p>}
        <form key={draft?.token} action={createEventAction} className="mt-base grid gap-base sm:grid-cols-2">
          <input type="hidden" name="lang" value={lang} />
          <Field label={t.opportunities.titleEn} name="title_en" defaultValue={d.title_en} required dir="ltr" />
          <Field label={t.opportunities.titleAr} name="title_ar" defaultValue={d.title_ar} dir="rtl" />
          <TextArea label={`${t.events.summary} (EN)`} name="summary_en" defaultValue={d.summary_en} required dir="ltr" rows={3} />
          <TextArea label={`${t.events.summary} (AR)`} name="summary_ar" defaultValue={d.summary_ar} dir="rtl" rows={3} />
          <Select label={t.events.type} name="type" defaultValue={d.type} options={EVENT_TYPES} lang={lang} required />
          <Select label={t.events.format} name="format" defaultValue={d.format} options={EVENT_FORMATS} lang={lang} required />
          <Select label={t.common.city} name="city" defaultValue={d.city} options={CITIES} lang={lang} required />
          <Field label={t.events.venue} name="venue" defaultValue={d.venue} required />
          <Field label={t.admin.startsAt} name="starts_at" defaultValue={d.starts_at} type="datetime-local" required />
          <Field label={t.admin.endsAt} name="ends_at" defaultValue={d.ends_at} type="datetime-local" required />
          <Field label={t.events.capacity} name="capacity" type="number" required defaultValue={d.capacity ?? 80} />
          <div className="flex items-end"><button className="btn-primary">{t.common.publish}</button></div>
        </form>
      </section>
    </div>
  );
}
