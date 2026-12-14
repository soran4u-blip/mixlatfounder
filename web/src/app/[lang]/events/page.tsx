import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { formatDate, formatNumber, getDictionary, isLocale, pick } from "@/lib/i18n";
import { pastEvents, upcomingEvents } from "@/lib/data";
import { CITIES, EVENT_FORMATS, EVENT_TYPES, label } from "@/lib/taxonomy";
import { DateBlock, EmptyState, EventCard, PageHeader, SampleTag } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/events">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).events.title } : {};
}

export default async function EventsPage({ params }: PageProps<"/[lang]/events">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const upcoming = upcomingEvents();
  const past = pastEvents();
  const featured = upcoming[0];
  const remaining = featured ? upcoming.slice(1) : [];

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.events.title} intro={t.events.intro} />

      <section aria-labelledby="upcoming-heading">
        <div className="mb-base flex flex-wrap items-end justify-between gap-sm">
          <h2 id="upcoming-heading" className="section-title">
            {t.events.upcoming} <span className="tabular-nums text-on-surface-subtle">({formatNumber(upcoming.length, lang)})</span>
          </h2>
        </div>

        {featured ? (
          <article className="relative isolate overflow-hidden rounded-2xl border border-outline bg-surface shadow-card">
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
                  <span className="font-headline text-label-md font-semibold text-coral-text">{lang === "ar" ? "الفعالية التالية" : "Next up"}</span>
                  <span className="text-label-md text-on-surface-muted">{label(EVENT_TYPES, featured.type, lang)}, {label(EVENT_FORMATS, featured.format, lang)}</span>
                  <SampleTag show={featured.is_sample} lang={lang} />
                </div>
                <h3 className="mt-xs font-headline text-headline-md text-balance text-on-surface">
                  <Link href={`/${lang}/events/${featured.slug}`} className="hover:underline hover:underline-offset-4">{pick(featured, "title", lang)}</Link>
                </h3>
                <p className="mt-sm max-w-[48rem] text-body-md leading-relaxed text-on-surface-muted">{pick(featured, "summary", lang)}</p>
                <div className="mt-base flex flex-wrap items-center gap-base text-label-md text-on-surface-subtle">
                  <span className="inline-flex items-center gap-xs"><CalendarDays className="size-4" aria-hidden />{formatDate(featured.starts_at, lang, { dateStyle: "full" })}</span>
                  <span className="inline-flex items-center gap-xs"><MapPin className="size-4" aria-hidden />{label(CITIES, featured.city, lang)}</span>
                </div>
                <div className="mt-lg">
                  <Link href={`/${lang}/events/${featured.slug}`} className="btn-primary">{t.events.register}<Arrow className="size-4" aria-hidden /></Link>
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
          <h2 id="past-heading" className="section-title mb-base">
            {t.events.past} <span className="tabular-nums text-on-surface-subtle">({formatNumber(past.length, lang)})</span>
          </h2>
          <div className="grid gap-base opacity-85 md:grid-cols-2">{past.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
        </section>
      )}
    </div>
  );
}
