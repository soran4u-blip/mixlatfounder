import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { formatDate, getDictionary, isLocale, pick, type Locale } from "@/lib/i18n";
import { featuredStartups, listOpportunities, listStartups, upcomingEvents } from "@/lib/data";
import { CITIES, label } from "@/lib/taxonomy";
import { HeroSearch } from "@/components/hero-search";
import { EmptyState, EventCard, Notice, OpportunityCard, StartupCard } from "@/components/ui";

export const dynamic = "force-dynamic";

const EVENT_COVERS = [
  "/images/mixlat_event_meetup_1796931696368.webp",
  "/images/mixlat_erbil_workshop_1796931697059.webp",
];

type BoardItem = { key: string; date: string; href: string; title: string; detail: string; kind: "event" | "deadline" };

/** What happens next on Mixlat: upcoming events and application deadlines, in date order. */
function comingUp(lang: Locale, events: ReturnType<typeof upcomingEvents>, opps: ReturnType<typeof listOpportunities>) {
  const t = getDictionary(lang).home;
  const items: BoardItem[] = [
    ...events.map((e) => ({
      key: `e${e.id}`, date: e.starts_at, href: `/${lang}/events/${e.slug}`, title: pick(e, "title", lang), kind: "event" as const,
      detail: e.city === "online" ? t.boardOnline : t.boardEvent.replace("{city}", label(CITIES, e.city, lang)),
    })),
    ...opps.map((o) => ({
      key: `o${o.id}`, date: `${o.deadline}T23:59:00`, href: `/${lang}/opportunities/${o.id}`, title: pick(o, "title", lang), kind: "deadline" as const,
      detail: `${t.boardDeadline}${lang === "ar" ? "، " : ", "}${o.org_name}`,
    })),
  ];
  return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
}

export default async function Home({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const h = t.home;
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const allStartups = listStartups();
  const featured = featuredStartups(3);
  const events = upcomingEvents(20);
  const opps = listOpportunities({}, 20);
  const board = comingUp(lang, events.slice(0, 4), opps.slice(0, 3));

  const routes = [
    { key: "founder", href: `/${lang}/account/startups/new`, ...h.routes.founder },
    { key: "investor", href: `/${lang}/investors`, ...h.routes.investor },
    { key: "talent", href: `/${lang}/opportunities?category=job`, ...h.routes.talent },
    { key: "partner", href: `/${lang}/partners`, ...h.routes.partner },
  ];

  const sectionHead = (title: string, href: string) => (
    <div className="mb-lg flex flex-wrap items-end justify-between gap-sm">
      <h2 className="font-headline text-headline-lg text-on-surface text-balance">{title}</h2>
      <Link href={href} className="inline-flex min-h-11 items-center gap-xs font-headline text-label-lg text-on-surface-muted hover:text-on-surface hover:underline">
        {h.seeAll} <Arrow className="size-4" aria-hidden />
      </Link>
    </div>
  );

  return (
    <>
      {sp.deleted && (
        <div className="container-page pt-base"><Notice kind="success">{lang === "ar" ? "تم حذف حسابك." : "Your account has been deleted."}</Notice></div>
      )}

      {/* Hero: the promise and the search on one side, what is actually happening next on the other. */}
      <section className="border-b border-outline">
        <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-xl py-2xl lg:grid-cols-12 lg:items-center lg:gap-2xl lg:py-3xl">
          <div className="min-w-0 lg:col-span-7">
            <h1 className="hero-title max-w-[15ch] font-headline text-on-surface text-balance">{h.heroTitle}</h1>
            <p className="mt-base max-w-[46ch] text-body-lg text-on-surface-muted">{h.heroLead}</p>
            <div className="mt-lg max-w-[40rem]">
              <HeroSearch
                lang={lang}
                startups={allStartups.map((s) => ({ id: s.id, slug: s.slug, name_en: s.name_en, name_ar: s.name_ar, tagline_en: s.tagline_en, tagline_ar: s.tagline_ar, city: s.city, sector: s.sector }))}
                events={events.map((e) => ({ id: e.id, slug: e.slug, title_en: e.title_en, title_ar: e.title_ar, city: e.city }))}
                opportunities={opps.map((o) => ({ id: o.id, title_en: o.title_en, title_ar: o.title_ar, org_name: o.org_name }))}
              />
            </div>
            <nav aria-label={h.popular.replace(":", "")} className="mt-base flex flex-wrap items-center gap-xs text-label-md">
              <span className="text-on-surface-subtle">{h.popular}</span>
              {([
                [`/${lang}/startups?sector=fintech&city=baghdad`, h.popularLinks.fintechBaghdad],
                [`/${lang}/opportunities?category=grant`, h.popularLinks.grants],
                [`/${lang}/startups?city=erbil`, h.popularLinks.erbil],
                [`/${lang}/opportunities?closes=30`, h.popularLinks.closingSoon],
              ] as const).map(([href, text]) => (
                <Link key={href} href={href} className="inline-flex min-h-8 items-center rounded-full border border-outline bg-surface px-3 text-on-surface-muted hover:border-on-surface hover:text-on-surface">
                  {text}
                </Link>
              ))}
            </nav>
          </div>

          <aside aria-labelledby="board-title" className="min-w-0 lg:col-span-5">
            <div className="rounded-3xl bg-deep-teal p-lg text-on-deep-teal sm:p-xl">
              <h2 id="board-title" className="font-headline text-title-lg">{h.boardTitle}</h2>
              {board.length ? (
                <ol className="mt-base divide-y divide-on-deep-teal/15">
                  {board.map((b, i) => (
                    <li key={b.key} className="board-row" style={{ ["--i" as string]: i }}>
                      <Link href={b.href} className="group flex items-center gap-base py-md">
                        <span className={`flex shrink-0 flex-col items-center leading-none ${lang === "ar" ? "w-20" : "w-12"}`} aria-hidden>
                          <span className="font-headline text-[28px] font-semibold tabular-nums text-vibrant-coral">{formatDate(b.date, lang, { day: "numeric" })}</span>
                          <span className="mt-1 whitespace-nowrap text-label-md text-on-deep-teal/70">{formatDate(b.date, lang, { month: "short" })}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-headline text-title-md group-hover:underline">{b.title}</span>
                          <span className="block truncate text-label-md text-on-deep-teal/70">
                            <span className="sr-only">{formatDate(b.date, lang, { day: "numeric", month: "long" })}: </span>{b.detail}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-base text-body-md text-on-deep-teal/80">{h.boardEmpty}</p>
              )}
              <div className="mt-sm flex flex-wrap gap-x-lg border-t border-on-deep-teal/15 pt-xs font-headline text-label-lg">
                <Link href={`/${lang}/events`} className="inline-flex min-h-11 items-center gap-xs hover:underline">{h.boardEvents} <Arrow className="size-4" aria-hidden /></Link>
                <Link href={`/${lang}/opportunities`} className="inline-flex min-h-11 items-center gap-xs hover:underline">{h.boardOpps} <Arrow className="size-4" aria-hidden /></Link>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* One path per audience (founders, investors, talent, organisations). */}
      <section aria-labelledby="routes-title" className="container-page py-2xl lg:py-3xl">
        <h2 id="routes-title" className="font-headline text-headline-md text-on-surface">{h.routesTitle}</h2>
        <ul className="mt-lg grid gap-x-xl gap-y-lg sm:grid-cols-2 lg:grid-cols-4">
          {routes.map((r) => (
            <li key={r.key} className="flex flex-col border-t-2 border-on-surface pt-base">
              <h3 className="font-headline text-title-lg text-on-surface">{r.title}</h3>
              <p className="mt-xs flex-1 text-body-md text-on-surface-muted">{r.body}</p>
              <Link href={r.href} className="mt-xs inline-flex min-h-11 items-center gap-xs self-start font-headline text-label-lg font-semibold text-on-surface underline decoration-vibrant-coral decoration-2 underline-offset-4 hover:decoration-on-surface">
                {r.cta} <Arrow className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page border-t border-outline py-2xl lg:py-3xl">
        {sectionHead(h.featured, `/${lang}/startups?verified=1`)}
        {featured.length ? (
          <div className="grid gap-base md:grid-cols-3">
            {featured.map((s) => <StartupCard key={s.id} s={s} lang={lang} />)}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-2xl lg:py-3xl">
        {sectionHead(h.upcoming, `/${lang}/events`)}
        {events.length ? (
          <div className="grid gap-base md:grid-cols-2">
            {events.slice(0, 2).map((e, idx) => <EventCard key={e.id} e={e} lang={lang} coverImage={EVENT_COVERS[idx % EVENT_COVERS.length]} />)}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-2xl lg:py-3xl">
        {sectionHead(h.latest, `/${lang}/opportunities`)}
        {opps.length ? (
          <div className="grid gap-base md:grid-cols-2 lg:grid-cols-3">
            {opps.slice(0, 3).map((o) => <OpportunityCard key={o.id} o={o} lang={lang} />)}
          </div>
        ) : (
          <EmptyState>{t.common.noResults}</EmptyState>
        )}
      </section>

      <section className="container-page border-t border-outline py-2xl lg:py-3xl">
        <div className="grid items-center gap-xl lg:grid-cols-12">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-panel lg:col-span-6">
            <Image src="/images/mixlat_founders_collaboration_1796931696307.webp" alt={t.programs.collabAlt} width={1200} height={750} unoptimized className="h-full w-full object-cover" />
          </div>
          <div className="lg:col-span-6 lg:ps-8">
            <h2 className="font-headline text-headline-lg text-on-surface text-balance">{h.editorialSplitTitle}</h2>
            <p className="mt-base max-w-[52ch] text-body-lg text-on-surface-muted">{h.editorialSplitBody}</p>
            <Link href={`/${lang}/about`} className="btn-primary mt-lg min-h-11">{h.editorialSplitCta} <Arrow className="size-4" aria-hidden /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
