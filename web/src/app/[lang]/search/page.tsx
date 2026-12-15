import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventCard, EmptyState, OpportunityCard, PageHeader, StartupCard } from "@/components/ui";
import { CITIES, label } from "@/lib/taxonomy";
import { COUNTS, formatNumber, getDictionary, isLocale, plural } from "@/lib/i18n";
import { first } from "@/lib/form-messages";
import { listOpportunities, listStartups, logSearch, upcomingEvents } from "@/lib/data";
import { normalizeArabic } from "@/lib/text";

export async function generateMetadata({ params }: PageProps<"/[lang]/search">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: lang === "ar" ? "البحث" : "Search Mixlat", robots: { index: false, follow: true } };
}

export default async function SearchPage({ params, searchParams }: PageProps<"/[lang]/search">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  const cityValue = first(sp.city);
  const city = cityValue && cityValue in CITIES ? cityValue : undefined;
  const needle = normalizeArabic(q);
  // Each section previews up to PREVIEW items; counts show every match.
  const PREVIEW = 12;
  const allStartups = listStartups({ q, city, lang });
  const allEvents = upcomingEvents(100)
    .filter((event) => {
      const cityMatches = !city || event.city === city;
      const textMatches = !needle || [
        event.title_en, event.title_ar, event.summary_en, event.summary_ar, event.city,
        label(CITIES, event.city, "en"), label(CITIES, event.city, "ar"),
      ].some((value) => normalizeArabic(value ?? "").includes(needle));
      return cityMatches && textMatches;
    });
  const allOpportunities = listOpportunities({ q, city }, 100);
  const startups = allStartups.slice(0, PREVIEW);
  const events = allEvents.slice(0, PREVIEW);
  const opportunities = allOpportunities.slice(0, PREVIEW);
  const total = allStartups.length + allEvents.length + allOpportunities.length;
  if (q) logSearch("all", q, total, lang);
  const t = getDictionary(lang);
  const ar = lang === "ar";
  const queryString = new URLSearchParams({ ...(q ? { q } : {}), ...(city ? { city } : {}) }).toString();
  const filteredQuery = queryString ? `?${queryString}` : "";

  return (
    <div className="container-page pb-3xl">
      <PageHeader
        title={ar ? "اكتشف منظومة ميكسلات" : "Explore the Mixlat ecosystem"}
        intro={ar ? "ابحث عن الشركات الناشئة والفعاليات والفرص في مكان واحد." : "Search startups, upcoming events, and opportunities across Iraq in one place."}
      />
      <form action={`/${lang}/search`} method="GET" role="search" className="card mb-2xl grid gap-base sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-end">
        <div>
          <label htmlFor="search-q" className="label">{ar ? "ماذا تبحث عنه؟" : "What are you looking for?"}</label>
          <input id="search-q" name="q" type="search" defaultValue={q} autoComplete="off" className="field" placeholder={ar ? "شركة، فعالية، منحة، فرصة..." : "A startup, event, grant, opportunity..."} />
        </div>
        <div>
          <label htmlFor="search-city" className="label">{t.common.city}</label>
          <select id="search-city" name="city" defaultValue={city ?? ""} className="field">
            <option value="">{t.home.allIraq}</option>
            {Object.entries(CITIES).map(([key]) => <option key={key} value={key}>{label(CITIES, key, lang)}</option>)}
          </select>
        </div>
        <button className="btn-primary">{t.home.search}</button>
      </form>

      <div aria-live="polite" className="mb-lg flex flex-wrap items-center gap-sm">
        <p className="font-headline text-label-lg text-on-surface-muted">
          {plural(total, lang, COUNTS[lang].results)}
        </p>
        {city && <span className="chip">{label(CITIES, city, lang)}</span>}
        {q && <span className="chip">“{q}”</span>}
        {(q || city) && <Link href={`/${lang}/search`} className="font-headline text-label-md underline">{t.common.clearAll}</Link>}
      </div>

      {total === 0 ? (
        <EmptyState action={<Link href={`/${lang}/startups`} className="btn-teal">{ar ? "استعرض الشركات الناشئة" : "Browse startups"}</Link>}>
          {ar ? "لم نعثر على نتائج مطابقة. جرّب كلمات أخرى أو أزل بعض عوامل التصفية." : "No matches yet. Try another search term or remove a filter."}
        </EmptyState>
      ) : (
        <div className="space-y-2xl">
          {startups.length > 0 && (
            <section aria-labelledby="search-startups">
              <div className="mb-base flex items-center justify-between gap-sm">
                <h2 id="search-startups" className="section-title">{t.nav.startups} <span className="text-label-md text-on-surface-subtle">({formatNumber(allStartups.length, lang)})</span></h2>
                <Link href={`/${lang}/startups${filteredQuery}`} className="font-headline text-label-md underline">{t.home.seeAll}</Link>
              </div>
              <div className="grid gap-base md:grid-cols-2 xl:grid-cols-3">{startups.map((startup) => <StartupCard key={startup.id} s={startup} lang={lang} />)}</div>
            </section>
          )}
          {events.length > 0 && (
            <section aria-labelledby="search-events">
              <div className="mb-base flex items-center justify-between gap-sm">
                <h2 id="search-events" className="section-title">{t.nav.events} <span className="text-label-md text-on-surface-subtle">({formatNumber(allEvents.length, lang)})</span></h2>
                <Link href={`/${lang}/events`} className="font-headline text-label-md underline">{t.home.seeAll}</Link>
              </div>
              <div className="grid gap-base md:grid-cols-2">{events.map((event) => <EventCard key={event.id} e={event} lang={lang} />)}</div>
            </section>
          )}
          {opportunities.length > 0 && (
            <section aria-labelledby="search-opportunities">
              <div className="mb-base flex items-center justify-between gap-sm">
                <h2 id="search-opportunities" className="section-title">{t.nav.opportunities} <span className="text-label-md text-on-surface-subtle">({formatNumber(allOpportunities.length, lang)})</span></h2>
                <Link href={`/${lang}/opportunities${filteredQuery}`} className="font-headline text-label-md underline">{t.home.seeAll}</Link>
              </div>
              <div className="grid gap-base md:grid-cols-2">{opportunities.map((opportunity) => <OpportunityCard key={opportunity.id} o={opportunity} lang={lang} />)}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
