import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { pastEvents, upcomingEvents } from "@/lib/data";
import { CITIES, EVENT_FORMATS, EVENT_TYPES, label } from "@/lib/taxonomy";
import { EmptyState, EventCard, PageHeader, SampleTag } from "@/components/ui";
import { DateBlock } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/events">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).events.title } : {};
}

export default async function EventsPage({ params }: PageProps<"/[lang]/events">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const upcoming = upcomingEvents();
  const past = pastEvents();
  const featured = upcoming[0];
  const remaining = featured ? upcoming.slice(1) : [];

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.events.title} intro={t.events.intro} />

      <section aria-labelledby="upcoming-heading">
        <div className="mb-base flex flex-wrap items-end justify-between gap-sm">
          <div>
            <p className="mb-xs font-headline text-label-sm font-semibold uppercase tracking-[.16em] text-coral-text">{lang === "ar" ? "اكتشف والتقِ" : "Discover & connect"}</p>
            <h2 id="upcoming-heading" className="section-title">{t.events.upcoming}</h2>
          </div>
          <span className="rounded-full border border-outline bg-surface px-md py-xs text-label-md tabular-nums text-on-surface-muted">
            {upcoming.length} {lang === "ar" ? "فعالية قادمة" : "upcoming"}
          </span>
        </div>

        {featured ? (
          <article className="relative isolate overflow-hidden rounded-2xl border border-outline bg-surface shadow-card">
            <div aria-hidden className="absolute -end-24 -top-28 -z-10 size-80 rounded-full bg-coral-tint/70 blur-3xl" />
            <div className="grid gap-lg p-lg sm:p-xl lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
              <div className="flex items-center gap-base lg:block">
                <DateBlock iso={featured.starts_at} lang={lang} />
                <div className="lg:hidden">
                  <p className="font-headline text-label-md text-coral-text">{label(EVENT_TYPES, featured.type, lang)} · {label(EVENT_FORMATS, featured.format, lang)}</p>
                  <p className="mt-xs text-body-md text-on-surface-muted">{formatDate(featured.starts_at, lang, { dateStyle: "full" })}</p>
                </div>
              </div>
              <div className="min-w-0">
                <div className="hidden flex-wrap items-center gap-sm lg:flex">
                  <span className="font-headline text-label-md font-semibold uppercase tracking-wide text-coral-text">{lang === "ar" ? "الفعالية القادمة" : "UP NEXT"}</span>
                  <span className="text-on-surface-subtle">·</span>
                  <span className="text-label-md text-on-surface-muted">{label(EVENT_TYPES, featured.type, lang)} · {label(EVENT_FORMATS, featured.format, lang)}</span>
                  <SampleTag show={featured.is_sample} lang={lang} />
                </div>
                <h3 className="mt-xs font-headline text-headline-md text-balance text-on-surface">{pick(featured, "title", lang)}</h3>
                <p className="mt-sm max-w-3xl text-body-md leading-relaxed text-on-surface-muted">{pick(featured, "summary", lang)}</p>
                <div className="mt-base flex flex-wrap items-center gap-base text-label-md text-on-surface-subtle">
                  <span className="inline-flex items-center gap-xs"><CalendarDays className="size-4" aria-hidden />{formatDate(featured.starts_at, lang, { dateStyle: "full" })}</span>
                  <span className="inline-flex items-center gap-xs"><MapPin className="size-4" aria-hidden />{label(CITIES, featured.city, lang)}</span>
                </div>
                <div className="mt-lg">
                  <Link href={`/${lang}/events/${featured.slug}`} className="btn-primary">{t.events.register}<ArrowUpRight className="size-4" aria-hidden /></Link>
                </div>
              </div>
            </div>
          </article>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}

        {remaining.length > 0 && (
          <div className="mt-lg grid gap-base md:grid-cols-2">
            {remaining.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="mt-3xl border-t border-outline pt-2xl">
          <div className="mb-base flex items-end justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-sm font-semibold uppercase tracking-[.16em] text-on-surface-subtle">{lang === "ar" ? "من أرشيفنا" : "From the archive"}</p>
              <h2 id="past-heading" className="section-title">{t.events.past}</h2>
            </div>
            <span className="text-label-md tabular-nums text-on-surface-subtle">{past.length}</span>
          </div>
          <div className="grid gap-base opacity-85 md:grid-cols-2">{past.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
        </section>
      )}
    </div>
  );
}
