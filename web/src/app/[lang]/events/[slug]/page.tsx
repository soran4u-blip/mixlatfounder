import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, CalendarPlus, MapPin, MonitorSmartphone, Ticket } from "lucide-react";
import { COUNTS, formatDate, formatNumber, getDictionary, isLocale, pick, plural } from "@/lib/i18n";
import { getEvent, isBookmarked, userRegistration } from "@/lib/data";
import { BookmarkButton } from "@/components/bookmark-button";
import { getCurrentUser } from "@/lib/auth";
import { cancelRegistrationAction, registerForEventAction } from "@/lib/actions";
import { CITIES, EVENT_FORMATS, EVENT_TYPES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { ShareButton } from "@/components/share-button";
import { DateBlock, Notice, SampleTag } from "@/components/ui";
import { Checkbox, Field, Honeypot } from "@/components/form-bits";

type AgendaItem = { time: string; en: string; ar: string };
type Speaker = { name: string; role: string };

export async function generateMetadata({ params }: PageProps<"/[lang]/events/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const e = getEvent(slug);
  if (!e || !isLocale(lang)) return {};
  return { title: pick(e, "title", lang), description: pick(e, "summary", lang), ...(e.status === "cancelled" ? { robots: { index: false } } : {}) };
}

export default async function EventPage({ params, searchParams }: PageProps<"/[lang]/events/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const e = getEvent(slug);
  if (!e) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const reg = user ? userRegistration(e.id, user.id) : undefined;
  const bookmarked = user ? isBookmarked(user.id, "event", e.id) : false;
  const agenda = JSON.parse(e.agenda_json) as AgendaItem[];
  const speakers = JSON.parse(e.speakers_json) as Speaker[];
  const left = Math.max(0, e.capacity - e.registered);
  const pct = Math.min(100, Math.round((e.registered / e.capacity) * 100));
  const isPast = e.ends_at < new Date().toISOString().slice(0, 19);
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/events/${e.slug}`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  return (
    <div className="container-page pt-xl">
      <section className="relative overflow-hidden rounded-xl bg-panel p-lg text-on-surface sm:p-2xl">
        <div aria-hidden className="absolute -end-16 -top-16 size-56 rounded-full bg-vibrant-coral/25 blur-3xl" />
        <div className="relative flex flex-col gap-base sm:flex-row sm:items-center">
          <DateBlock iso={e.starts_at} lang={lang} />
          <div>
            <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">
              {label(EVENT_TYPES, e.type, lang)} · {label(EVENT_FORMATS, e.format, lang)} <SampleTag show={e.is_sample} lang={lang} />
            </p>
            <h1 className="font-headline text-headline-lg text-balance">{pick(e, "title", lang)}</h1>
            <p className="mt-xs max-w-[42rem] text-body-lg text-on-surface-muted">{pick(e, "summary", lang)}</p>
            <div className="mt-base flex flex-wrap gap-sm">
              <a href={`/api/v1/events/${e.slug}/calendar.ics?lang=${lang}`} className="btn-teal" download>
                <CalendarPlus className="size-4" aria-hidden /> {t.events.addToCalendar}
              </a>
              <BookmarkButton lang={lang} targetType="event" targetId={e.id} bookmarked={bookmarked} backTo={`/${lang}/events/${e.slug}`} signedIn={!!user} />
              <ShareButton title={pick(e, "title", lang)} label={t.common.share} copiedLabel={t.common.linkCopied} />
            </div>
          </div>
        </div>
      </section>

      <div className="mt-lg grid gap-lg lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-lg">
          <section className="card grid gap-base sm:grid-cols-3">
            <div className="flex gap-sm"><CalendarDays className="size-5 text-coral-text" aria-hidden />
              <div><p className="font-headline text-label-md text-on-surface-subtle">{t.events.when}</p>
                <p className="text-body-md">{formatDate(e.starts_at, lang, { dateStyle: "full" })}</p>
                <p className="text-body-md tabular-nums">{formatDate(e.starts_at, lang, { timeStyle: "short" })} – {formatDate(e.ends_at, lang, { timeStyle: "short" })}</p></div></div>
            <div className="flex gap-sm"><MapPin className="size-5 text-coral-text" aria-hidden />
              <div><p className="font-headline text-label-md text-on-surface-subtle">{t.events.venue}</p>
                <p className="text-body-md">{e.venue}</p><p className="text-body-md">{label(CITIES, e.city, lang)}</p></div></div>
            <div className="flex gap-sm"><MonitorSmartphone className="size-5 text-coral-text" aria-hidden />
              <div><p className="font-headline text-label-md text-on-surface-subtle">{t.events.format}</p>
                <p className="text-body-md">{label(EVENT_FORMATS, e.format, lang)}</p></div></div>
          </section>

          {agenda.length > 0 && (
            <section className="card">
              <h2 className="section-title">{t.events.agenda}</h2>
              <ol className="mt-base flex flex-col">
                {agenda.map((a) => (
                  <li key={a.time} className="flex gap-base border-b border-outline py-md last:border-0">
                    <span className="w-16 shrink-0 font-headline text-label-lg text-deep-teal tabular-nums" dir="ltr">{a.time}</span>
                    <span className="text-body-md text-on-surface">{a[lang]}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {speakers.length > 0 && (
            <section className="card">
              <h2 className="section-title">{t.events.speakers}</h2>
              <ul className="mt-base grid gap-base sm:grid-cols-2">
                {speakers.map((sp2) => (
                  <li key={sp2.name} className="flex items-center gap-md rounded-md bg-surface-subtle p-md">
                    <span className="flex size-11 items-center justify-center rounded-full bg-coral-tint font-headline text-label-lg text-coral-text">
                      {sp2.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </span>
                    <div><p className="font-headline text-title-md">{sp2.name}</p><p className="text-body-md text-on-surface-subtle">{sp2.role}</p></div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="order-first flex flex-col gap-lg lg:order-none">
          <section className="card lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <span className="font-headline text-label-lg text-on-surface">{t.events.capacity}</span>
              <span className="font-headline text-label-lg tabular-nums text-on-surface-subtle">
                {formatNumber(e.registered, lang)} / {formatNumber(e.capacity, lang)}
              </span>
            </div>
            <div className="mt-sm h-2 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className={`h-full rounded-full ${pct > 85 ? "bg-vibrant-coral" : "bg-deep-teal"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-xs text-label-md text-on-surface-subtle">{left > 0 ? plural(left, lang, COUNTS[lang].seatsLeft) : t.events.full}</p>

            {error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
            {first(sp.unregistered) && <div className="mt-base"><Notice kind="success">{t.eventEdit.unregistered}</Notice></div>}

            <div className="mt-lg">
              {e.status === "cancelled" ? (
                <Notice kind="warning">{t.eventEdit.cancelledPublic}</Notice>
              ) : isPast ? (
                <Notice>{t.events.past}</Notice>
              ) : reg ? (
                <div className="flex flex-col gap-sm">
                  <Link href={`/${lang}/tickets/${reg.ticket_code}`} className="btn-teal w-full">
                    <Ticket className="size-4" aria-hidden /> {t.events.registered} — {t.events.ticket}
                  </Link>
                  {!reg.checked_in_at && (
                    <form action={cancelRegistrationAction}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="code" value={reg.ticket_code} />
                      <input type="hidden" name="back" value={`/${lang}/events/${e.slug}`} />
                      <button className="btn-ghost w-full text-label-md">{t.eventEdit.unregister}</button>
                    </form>
                  )}
                </div>
              ) : left === 0 ? (
                <Notice kind="warning">{t.events.full}</Notice>
              ) : user ? (
                <form key={draft?.token} action={registerForEventAction} className="flex flex-col gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="event_id" value={e.id} />
                  <Checkbox label={t.mail.remind} name="remind" />
                  <button className="btn-primary w-full">{t.events.register}</button>
                </form>
              ) : (
                <div className="flex flex-col gap-base">
                  {/* Guest registration first and clearly labelled; account sign-in is the secondary path (Baymard guest checkout research). */}
                  <form key={draft?.token} action={registerForEventAction} className="relative flex flex-col gap-sm">
                    <h2 className="font-headline text-title-md">{t.events.guestTitle}</h2>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="event_id" value={e.id} />
                    <Honeypot />
                    <Field label={t.common.name} name="name" defaultValue={d.name} required autoComplete="name" />
                    <Field label={t.common.email} name="email" defaultValue={d.email} type="email" required autoComplete="email" dir="ltr" />
                    <Checkbox label={t.mail.remind} name="remind" defaultChecked={d.remind === "on"} />
                    <button className="btn-primary h-11 w-full">{t.events.register}</button>
                  </form>
                  <p className="text-center text-body-md text-on-surface-subtle">
                    {t.events.haveAccount}{" "}
                    <Link href={`/${lang}/login?next=/${lang}/events/${e.slug}`} className="font-headline text-deep-teal underline">
                      {t.events.signInToRegister}
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
