import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BriefcaseBusiness, CalendarDays,
  Handshake, Rocket, Search, Sparkles,
} from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { featuredStartups, homeStats, listOpportunities, upcomingEvents } from "@/lib/data";
import { CITIES, label } from "@/lib/taxonomy";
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

  const cities = ["baghdad", "erbil", "basra", "sulaymaniyah", "mosul", "najaf"];
  const pathways = [
    { href: `/${lang}/startups`, title: t.nav.startups, body: t.home.featured, icon: Rocket, mark: "01" },
    { href: `/${lang}/events`, title: t.nav.events, body: t.home.upcoming, icon: CalendarDays, mark: "02" },
    { href: `/${lang}/opportunities`, title: t.nav.opportunities, body: t.home.latest, icon: BriefcaseBusiness, mark: "03" },
    { href: `/${lang}/partners`, title: t.nav.partners, body: t.home.partnerBody, icon: Handshake, mark: "04" },
  ];

  const sectionHead = (title: string, href: string) => (
    <div data-reveal className="mb-xl flex flex-col items-start justify-between gap-sm sm:flex-row sm:items-end">
      <h2 className="max-w-[42rem] font-headline text-headline-lg text-on-surface">{title}</h2>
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

      <section className="relative isolate overflow-hidden border-b border-outline">
        <div aria-hidden className="pointer-events-none absolute -top-40 end-[-8rem] size-[34rem] rounded-full bg-coral-tint/65 blur-3xl" />
        <div className="container-page relative grid items-center gap-2xl py-2xl sm:py-3xl lg:min-h-[620px] lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,.95fr)] lg:gap-3xl">
          <div className="relative z-10" data-reveal>
            <p className="mb-lg inline-flex items-center gap-sm rounded-full border border-coral-border/80 bg-surface px-md py-sm font-headline text-label-md font-semibold text-coral-text">
              <Sparkles className="size-4" aria-hidden />
              {t.brand.positioning}
            </p>
            <h1 className="max-w-[48rem] font-headline text-display-lg text-balance text-on-surface">
              {t.home.heroTitle}
              <span className="text-vibrant-coral">.</span>
            </h1>
            <p className="mt-lg max-w-[39rem] text-body-lg text-on-surface-muted text-pretty">{t.home.heroBody}</p>

            <form action={`/${lang}/startups`} className="mt-xl flex w-full max-w-[38rem] flex-col gap-sm sm:flex-row" role="search">
              <label className="sr-only" htmlFor="hero-q">{t.home.searchPlaceholder}</label>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute start-base top-1/2 size-5 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
                <input id="hero-q" name="q" placeholder={t.home.searchPlaceholder} className="field h-14 rounded-full border-outline bg-surface ps-2xl shadow-card-hover" />
              </div>
              <button className="btn-primary h-14 px-xl">{t.home.search}<Arrow className="size-4" aria-hidden /></button>
            </form>

            <div className="mt-base flex flex-wrap gap-sm">
              <Link href={`/${lang}/account/startups/new`} className="btn-primary min-h-12"><Rocket className="size-4" aria-hidden /> {t.home.founderCta}</Link>
              <Link href={`/${lang}/events`} className="btn-teal min-h-12"><CalendarDays className="size-4" aria-hidden /> {t.nav.events}</Link>
            </div>
          </div>

          <div data-reveal className="network-stage relative mx-auto w-full max-w-[560px]">
            <div className="network-orbit-card relative overflow-hidden rounded-[2rem] bg-[#171715] p-6 text-[#f4f2e7] shadow-[0_28px_80px_-38px_rgba(19,19,19,.55)] sm:p-8">
              <div aria-hidden className="network-glow absolute -end-16 -top-20 size-64 rounded-full bg-[#ff5a1f]/25 blur-3xl" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="font-headline text-label-md font-semibold uppercase tracking-[.18em] text-[#ff9b73]">{lang === "ar" ? "ميكسلات / العراق" : "MIXLAT / IRAQ"}</p>
                  <p className="mt-2 max-w-[16rem] font-headline text-title-lg leading-snug text-[#f4f2e7]">{t.brand.tagline}</p>
                </div>
                <span className="rounded-full border border-white/15 px-3 py-1.5 text-[11px] text-white/65">01 — 04</span>
              </div>

              <svg viewBox="0 0 520 340" role="img" aria-label={t.brand.positioning} className="network-map relative mt-3 w-full overflow-visible">
                <defs>
                  <radialGradient id="mixlat-core" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ff8a5c" stopOpacity=".95" />
                    <stop offset="100%" stopColor="#ff5a1f" stopOpacity=".08" />
                  </radialGradient>
                </defs>
                <path className="network-line" d="M260 164 125 78 73 220 202 286 398 258 448 112 260 164 398 258 125 78 448 112 202 286 73 220" />
                <path className="network-line network-line-soft" d="M260 164 260 42M260 164 495 190M260 164 28 145" />
                <circle cx="260" cy="164" r="82" fill="url(#mixlat-core)" opacity=".28" />
                <circle cx="260" cy="164" r="45" fill="none" stroke="#ff8a5c" strokeOpacity=".4" />
                <circle cx="260" cy="164" r="26" fill="#ff5a1f" />
                <circle cx="260" cy="164" r="8" fill="#fff1e8" />
                {[[125,78],[73,220],[202,286],[398,258],[448,112],[260,42],[495,190],[28,145]].map(([cx,cy],i)=>(
                  <g key={i}>
                    <circle cx={cx} cy={cy} r={i<5?10:6} fill={i%2===0?"#ff8a5c":"#e8e4d8"} />
                    <circle className="network-node-halo" cx={cx} cy={cy} r="18" fill="none" stroke="#ff8a5c" strokeOpacity=".45" />
                  </g>
                ))}
                <text x="260" y="226" textAnchor="middle" fill="#f4f2e7" fontSize="13" fontWeight="600">MIXLAT</text>
              </svg>

              <div className="relative mt-1 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {cities.slice(0, 6).map((city) => (
                  <Link key={city} href={`/${lang}/startups?city=${city}`} className="group flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[.055] px-3 text-xs text-white/75 transition-colors hover:border-[#ff8a5c]/70 hover:bg-white/10 hover:text-white">
                    <span className="size-1.5 rounded-full bg-[#ff8a5c]" />
                    <span className="truncate">{label(CITIES, city, lang)}</span>
                    <ArrowUpRight className="ms-auto size-3.5 shrink-0 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                ))}
              </div>
              <div className="relative mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-white/45">
                <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#ff8a5c]" /> {lang === "ar" ? "منظومة واحدة، فرص متعددة" : "One ecosystem. Many possibilities."}</span>
                <span>{lang === "ar" ? "العراق" : "IRAQ"} · {new Date().getFullYear()}</span>
              </div>
            </div>
            <div aria-hidden className="pointer-events-none absolute -bottom-5 -start-4 -z-10 size-28 rounded-full border border-coral-border/80 sm:-start-8 sm:size-40" />
          </div>
        </div>
      </section>

      <section aria-label={lang === "ar" ? "أرقام رئيسية" : "Key numbers"} className="border-b border-outline bg-surface-subtle">
        <dl data-reveal="stagger" className="container-page grid grid-cols-2 gap-y-xl py-xl text-center lg:grid-cols-4 lg:py-2xl">
          {statItems.map(({ n, label: statLabel }) => (
            <div key={statLabel} className="flex flex-col">
              <dt className="order-2 text-body-md text-on-surface-muted">{statLabel}</dt>
              <dd className="font-headline text-headline-lg tabular-nums text-on-surface"><CountUp value={n} locale={lang === "ar" ? "ar-IQ" : "en-US"} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="container-page py-3xl">
        <div data-reveal className="mb-xl max-w-[42rem]">
          <p className="mb-sm font-headline text-label-md font-semibold uppercase tracking-[.16em] text-coral-text">{t.brand.name}</p>
          <h2 className="font-headline text-headline-lg text-on-surface">{t.brand.positioning}</h2>
          <p className="mt-sm text-body-md text-on-surface-muted">{t.home.heroBody}</p>
        </div>
        <div data-reveal="stagger" className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
          {pathways.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="pathway-card group flex min-h-[190px] flex-col justify-between rounded-2xl border border-outline bg-surface p-lg transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-coral-border hover:shadow-card-hover">
                <div className="flex items-start justify-between">
                  <span className="flex size-11 items-center justify-center rounded-full bg-panel text-on-surface transition-colors group-hover:bg-coral-tint"><Icon className="size-5" aria-hidden /></span>
                  <span className="font-mono text-xs text-on-surface-subtle">{item.mark}</span>
                </div>
                <div className="mt-xl">
                  <h3 className="font-headline text-title-lg text-on-surface">{item.title}</h3>
                  <p className="mt-1 line-clamp-2 text-label-md leading-relaxed text-on-surface-muted">{item.body}</p>
                  <Arrow className="mt-4 size-4 text-coral-text transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1" aria-hidden />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container-page border-t border-outline py-3xl">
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
          <div data-reveal="stagger" className="grid gap-base md:grid-cols-2">{events.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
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
