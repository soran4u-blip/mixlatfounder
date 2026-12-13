import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { featuredStartups, homeStats, listOpportunities, listStartups, upcomingEvents } from "@/lib/data";
import { CountUp, TolanReveal } from "@/components/motion";
import { LivingHero } from "@/components/living-hero";
import { EmptyState, EventCard, Notice, OpportunityCard, StartupCard } from "@/components/ui";

export const dynamic = "force-dynamic";

const EVENT_COVERS = [
  "/images/mixlat_event_meetup_1796931696368.webp",
  "/images/mixlat_erbil_workshop_1796931697059.webp",
];

export default async function Home({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);

  const stats = homeStats();
  const allStartups = listStartups();
  const startups = featuredStartups(3);
  const events = upcomingEvents(2);
  const allUpcomingEvents = upcomingEvents(20);
  const opps = listOpportunities({}, 3);
  const allOpps = listOpportunities({}, 20);

  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const statItems = [
    { n: stats.startups, label: t.home.stats.startups },
    { n: stats.events, label: t.home.stats.events },
    { n: stats.opportunities, label: t.home.stats.opportunities },
    { n: stats.cities, label: t.home.stats.cities },
  ];

  const sectionHead = (title: string, href: string) => (
    <TolanReveal className="mb-xl flex flex-col items-start justify-between gap-sm sm:flex-row sm:items-end">
      <h2 className="max-w-[42rem] font-headline text-headline-lg text-on-surface text-balance">{title}</h2>
      <Link href={href} className="inline-flex items-center gap-xs font-headline text-label-lg text-on-surface-muted hover:text-on-surface hover:underline whitespace-nowrap shrink-0">
        {t.home.seeAll} <Arrow className="size-4" aria-hidden />
      </Link>
    </TolanReveal>
  );

  return (
    <>
      {sp.deleted && (
        <div className="container-page pt-base"><Notice kind="success">Your account has been deleted.</Notice></div>
      )}

      <LivingHero
        lang={lang}
        startups={allStartups.map((s) => ({
          id: s.id,
          slug: s.slug,
          name_en: s.name_en,
          name_ar: s.name_ar,
          tagline_en: s.tagline_en,
          tagline_ar: s.tagline_ar,
          city: s.city,
          sector: s.sector,
        }))}
        events={allUpcomingEvents.map((e) => ({
          id: e.id,
          slug: e.slug,
          title_en: e.title_en,
          title_ar: e.title_ar,
          city: e.city,
        }))}
        opportunities={allOpps.map((o) => ({
          id: o.id,
          title_en: o.title_en,
          title_ar: o.title_ar,
          org_name: o.org_name,
          apply_mode: o.apply_mode,
          apply_url: o.apply_url,
        }))}
      />

      <section aria-label={lang === "ar" ? "أرقام رئيسية" : "Key numbers"} className="border-b border-outline bg-surface-subtle">
        <dl className="container-page grid grid-cols-2 gap-y-xl py-xl text-center lg:grid-cols-4 lg:py-2xl">
          {statItems.map(({ n, label: statLabel }, idx) => (
            <TolanReveal key={statLabel} delay={idx * 0.05} className="flex flex-col">
              <dt className="order-2 mt-1 text-body-md text-on-surface-muted">{statLabel}</dt>
              <dd className="font-headline text-headline-lg font-bold tabular-nums text-on-surface">
                <CountUp value={n} locale={lang === "ar" ? "ar-IQ" : "en-US"} />
              </dd>
            </TolanReveal>
          ))}
        </dl>
      </section>

      <section className="container-page py-3xl">
        {sectionHead(t.home.featured, `/${lang}/startups?verified=1`)}
        {startups.length ? (
          <div className="grid gap-base md:grid-cols-3">
            {startups.map((s, idx) => (
              <TolanReveal key={s.id} delay={idx * 0.07}>
                <StartupCard s={s} lang={lang} />
              </TolanReveal>
            ))}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-3xl">
        <div className="grid items-stretch gap-xl lg:grid-cols-12">
          <TolanReveal className="lg:col-span-6">
            <div className="relative aspect-[16/10] h-full overflow-hidden rounded-3xl border border-outline bg-panel">
              <Image
                src="/images/mixlat_founders_collaboration_1796931696307.webp"
                alt={t.programs.collabAlt}
                width={1200}
                height={750}
                unoptimized
                className="h-full w-full object-cover"
              />
            </div>
          </TolanReveal>
          <TolanReveal delay={0.08} className="flex flex-col justify-center lg:col-span-6 lg:ps-8">
            <h2 className="font-headline text-headline-lg text-on-surface text-balance">
              {t.home.editorialSplitTitle}
            </h2>
            <p className="mt-4 text-body-lg text-on-surface-muted">
              {t.home.editorialSplitBody}
            </p>
            <div className="mt-7">
              <Link href={`/${lang}/about`} className="btn-primary min-h-11">
                {t.home.editorialSplitCta}
                <Arrow className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </TolanReveal>
        </div>
      </section>

      <section className="container-page border-t border-outline py-3xl">
        {sectionHead(t.home.upcoming, `/${lang}/events`)}
        {events.length ? (
          <div className="grid gap-base md:grid-cols-2">
            {events.map((e, idx) => (
              <TolanReveal key={e.id} delay={idx * 0.08}>
                <EventCard e={e} lang={lang} coverImage={EVENT_COVERS[idx % EVENT_COVERS.length]} />
              </TolanReveal>
            ))}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-3xl">
        {sectionHead(t.home.latest, `/${lang}/opportunities`)}
        {opps.length ? (
          <div className="grid gap-base md:grid-cols-2 lg:grid-cols-3">
            {opps.map((o, idx) => (
              <TolanReveal key={o.id} delay={idx * 0.07}>
                <OpportunityCard o={o} lang={lang} />
              </TolanReveal>
            ))}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page grid gap-base border-t border-outline pt-3xl md:grid-cols-2">
        {[
          { href: `/${lang}/account/startups/new`, title: t.home.founderTitle, body: t.home.founderBody, cta: t.home.founderCta },
          { href: `/${lang}/partners`, title: t.home.partnerTitle, body: t.home.partnerBody, cta: t.home.partnerCta },
        ].map((b, idx) => (
          <TolanReveal key={b.href} delay={idx * 0.06}>
            <Link href={b.href} className="panel group flex h-full items-center gap-lg rounded-3xl border border-outline p-xl transition-colors hover:border-on-surface/30 hover:bg-surface">
              <div className="flex-1">
                <h2 className="font-headline text-headline-md text-on-surface">{b.title}</h2>
                <p className="mt-sm text-body-md text-on-surface-muted">{b.body}</p>
                <span className="mt-base inline-flex items-center gap-1.5 font-headline text-label-lg font-semibold text-on-surface underline-offset-4 group-hover:underline">
                  {b.cta} <Arrow className="size-4" aria-hidden />
                </span>
              </div>
            </Link>
          </TolanReveal>
        ))}
      </section>
    </>
  );
}
