import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowLeft, CalendarDays, Search, Rocket } from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { featuredStartups, homeStats, listOpportunities, upcomingEvents } from "@/lib/data";
import { CountUp } from "@/components/motion";
import { EmptyState, EventCard, Notice, OpportunityCard, StartupCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const stats = homeStats();
  const startups = featuredStartups(3);
  const events = upcomingEvents(2);
  const opps = listOpportunities({}, 3);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const statItems = [
    { n: stats.startups, label: t.home.stats.startups },
    { n: stats.events, label: t.home.stats.events },
    { n: stats.opportunities, label: t.home.stats.opportunities },
    { n: stats.cities, label: t.home.stats.cities },
  ];

  // Short headings are centred; cards and longer text stay start-aligned (WebAIM, Google style guide).
  const sectionHead = (title: string, href: string) => (
    <div data-reveal className="mb-xl flex flex-col items-center gap-sm text-center">
      <h2 className="font-headline text-headline-lg text-on-surface">{title}</h2>
      <Link href={href} className="inline-flex items-center gap-xs font-headline text-label-lg text-on-surface-muted hover:text-on-surface hover:underline">
        {t.home.seeAll} <Arrow className="size-4" aria-hidden />
      </Link>
    </div>
  );

  return (
    <>
      {sp.deleted && (
        <div className="container-page pt-base"><Notice kind="success">Your account has been deleted.</Notice></div>
      )}

      <section className="relative overflow-hidden">
        {/* Abstract orange shapes stand in for the reference site's characters; decorative only. */}
        <div aria-hidden className="float-slow pointer-events-none absolute -start-20 top-2 size-36 rounded-full bg-vibrant-coral sm:size-56 lg:-start-24 lg:top-32 lg:size-96" />
        <div aria-hidden className="float-fast pointer-events-none absolute end-[6%] top-10 size-12 rounded-full bg-coral-border sm:size-20 lg:size-24" />
        <div className="container-page relative flex flex-col items-center pb-3xl pt-2xl text-center">
          <p aria-hidden className="wordmark wordmark-in select-none">{t.brand.name}<span className="text-vibrant-coral">.</span></p>
          <h1 className="mt-lg max-w-[44rem] font-headline text-headline-md text-balance text-on-surface sm:text-headline-lg">{t.home.heroTitle}</h1>
          <p className="mt-base max-w-[38rem] text-body-lg text-on-surface-muted text-pretty">{t.home.heroBody}</p>
          <form action={`/${lang}/startups`} className="mt-xl flex w-full max-w-[36rem] flex-col gap-sm sm:flex-row" role="search">
            <label className="sr-only" htmlFor="hero-q">{t.home.searchPlaceholder}</label>
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-base top-1/2 size-5 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
              <input id="hero-q" name="q" placeholder={t.home.searchPlaceholder} className="field h-12 rounded-full ps-2xl" />
            </div>
            <button className="btn-primary h-12">{t.home.search}</button>
          </form>
          <div className="mt-base flex flex-wrap justify-center gap-sm">
            <Link href={`/${lang}/account/startups/new`} className="btn-teal"><Rocket className="size-4" aria-hidden /> {t.home.founderCta}</Link>
            <Link href={`/${lang}/events`} className="btn-ghost"><CalendarDays className="size-4" aria-hidden /> {t.nav.events}</Link>
          </div>
        </div>
      </section>

      <section aria-label="Key numbers" className="border-y border-outline bg-surface-subtle">
        <dl data-reveal="stagger" className="container-page grid grid-cols-2 gap-y-xl py-2xl text-center lg:grid-cols-4">
          {statItems.map(({ n, label }) => (
            <div key={label} className="flex flex-col">
              <dt className="order-2 text-body-md text-on-surface-muted">{label}</dt>
              <dd className="font-headline text-headline-lg tabular-nums text-on-surface"><CountUp value={n} locale={lang === "ar" ? "ar-IQ" : "en-US"} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container-page py-3xl">
        {sectionHead(t.home.featured, `/${lang}/startups?verified=1`)}
        {startups.length ? (
          <div data-reveal="stagger" className="grid gap-base md:grid-cols-3">{startups.map((s) => <StartupCard key={s.id} s={s} lang={lang} />)}</div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-3xl">
        {sectionHead(t.home.upcoming, `/${lang}/events`)}
        {events.length ? (
          <div data-reveal="stagger" className="grid gap-base md:grid-cols-2">{events.slice(0, 2).map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-3xl">
        {sectionHead(t.home.latest, `/${lang}/opportunities`)}
        {opps.length ? (
          <div data-reveal="stagger" className="grid gap-base md:grid-cols-2 lg:grid-cols-3">{opps.map((o) => <OpportunityCard key={o.id} o={o} lang={lang} />)}</div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section data-reveal="stagger" className="container-page grid gap-base border-t border-outline pt-3xl md:grid-cols-2">
        {[
          { href: `/${lang}/account/startups/new`, title: t.home.founderTitle, body: t.home.founderBody, cta: t.home.founderCta },
          { href: `/${lang}/partners`, title: t.home.partnerTitle, body: t.home.partnerBody, cta: t.home.partnerCta },
        ].map((b) => (
          <Link key={b.href} href={b.href} className="panel group flex items-center gap-lg p-xl transition-colors hover:bg-teal-tint/70">
            <div className="flex-1">
              <h2 className="font-headline text-headline-md text-on-surface">{b.title}</h2>
              <p className="mt-sm text-body-md text-on-surface-muted">{b.body}</p>
              <span className="mt-base inline-block font-headline text-label-lg text-on-surface underline-offset-4 group-hover:underline">{b.cta}</span>
            </div>
            <Arrow className="size-8 shrink-0 text-on-surface transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" aria-hidden />
          </Link>
        ))}
      </section>
    </>
  );
}
