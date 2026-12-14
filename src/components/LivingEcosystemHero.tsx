import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import { CITIES, SECTORS, txLabel } from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { isOpenOpportunity, isUpcomingEvent, normalizeArabic } from "../utils/format";

interface LivingHeroProps {
  onSelectStartup: (s: Startup) => void;
  onSelectEvent: (e: EventItem) => void;
  onSelectOpportunity: (o: Opportunity) => void;
}

type BoardItem =
  | { key: string; date: string; title: string; detail: string; kind: "event"; event: EventItem }
  | { key: string; date: string; title: string; detail: string; kind: "deadline"; opp: Opportunity };

export function LivingEcosystemHero({
  onSelectStartup,
  onSelectEvent,
  onSelectOpportunity,
}: LivingHeroProps) {
  const {
    lang,
    startups,
    events,
    opportunities,
    setActiveTab,
    setDirectoryQuery,
    setDirectoryCityFilter,
    setDirectorySectorFilter,
    setOppCategoryFilter,
    setOppWindowFilter,
  } = useEcosystem();
  const t = getDict(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const loc = lang === "ar" ? "ar-IQ" : "en-US";

  const [query, setQuery] = useState("");
  const [heroCity, setHeroCity] = useState("all");
  const [searchFocused, setSearchFocused] = useState(false);

  const board = useMemo<BoardItem[]>(() => {
    const upEvents = [...events]
      .filter(isUpcomingEvent)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 4);
    const openOpps = [...opportunities]
      .filter(isOpenOpportunity)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 3);

    const items: BoardItem[] = [
      ...upEvents.map((ev) => ({
        key: `ev-${ev.id}`,
        date: ev.startsAt,
        title: lang === "ar" ? ev.titleAr : ev.titleEn,
        detail:
          ev.city === "online"
            ? t.home.boardOnline
            : t.home.boardEvent.replace("{city}", txLabel(CITIES, ev.city, lang)),
        kind: "event" as const,
        event: ev,
      })),
      ...openOpps.map((op) => ({
        key: `op-${op.id}`,
        date: `${op.deadline}T23:59:00`,
        title: lang === "ar" ? op.titleAr : op.titleEn,
        detail: `${t.home.boardDeadline}${lang === "ar" ? "، " : ", "}${op.orgName}`,
        kind: "deadline" as const,
        opp: op,
      })),
    ];

    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [events, opportunities, lang, t.home.boardOnline, t.home.boardEvent, t.home.boardDeadline]);

  const instantMatches = useMemo(() => {
    const q = normalizeArabic(query.trim());
    if (!q) return null;
    const matchedStartups = startups
      .filter((s) => {
        if (heroCity !== "all" && s.city !== heroCity) return false;
        const cityLabel = txLabel(CITIES, s.city, lang);
        const sectorLabel = txLabel(SECTORS, s.sector, lang);
        const hay = normalizeArabic(
          `${s.nameEn} ${s.nameAr} ${s.taglineEn} ${s.taglineAr} ${s.city} ${s.sector} ${cityLabel} ${sectorLabel}`
        );
        return hay.includes(q);
      })
      .slice(0, 3);
    const matchedEvents = events
      .filter((e) => {
        if (!isUpcomingEvent(e)) return false;
        if (heroCity !== "all" && e.city !== heroCity) return false;
        const cityLabel = txLabel(CITIES, e.city, lang);
        const hay = normalizeArabic(`${e.titleEn} ${e.titleAr} ${e.city} ${cityLabel}`);
        return hay.includes(q);
      })
      .slice(0, 2);
    const matchedOpps = opportunities
      .filter((o) => {
        if (!isOpenOpportunity(o)) return false;
        if (heroCity !== "all" && o.city !== heroCity) return false;
        const hay = normalizeArabic(`${o.titleEn} ${o.titleAr} ${o.orgName}`);
        return hay.includes(q);
      })
      .slice(0, 2);
    return { startups: matchedStartups, events: matchedEvents, opps: matchedOpps };
  }, [query, heroCity, startups, events, opportunities, lang]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDirectoryQuery(query.trim());
    setDirectoryCityFilter(heroCity);
    setDirectorySectorFilter("all");
    setActiveTab("startups");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <section className="border-b border-outline">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-12 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-16">
        {/* Left: promise headline, instant search, popular shortcuts */}
        <div className="min-w-0 lg:col-span-7">
          <h1 className="hero-title max-w-[15ch] text-ink [text-wrap:balance]">
            {t.home.heroTitle}
          </h1>
          <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-ink-muted sm:text-lg">
            {t.home.heroLead}
          </p>

          <div className="relative mt-7 max-w-[40rem]">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-col gap-2.5 sm:flex-row"
              role="search"
            >
              <label htmlFor="mixlat-hero-search" className="sr-only">
                {t.home.searchPlaceholder}
              </label>
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-subtle"
                  aria-hidden="true"
                />
                <input
                  id="mixlat-hero-search"
                  type="search"
                  value={query}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchFocused(false);
                  }}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder={t.home.searchPlaceholder}
                  className="h-12 w-full rounded-full border border-outline-strong/60 bg-surface ps-12 pe-4 text-base text-ink placeholder:text-ink-subtle transition-colors focus:border-ink focus:outline-none"
                />
              </div>

              <div className="relative shrink-0">
                <label htmlFor="mixlat-hero-city" className="sr-only">
                  {t.home.cityPicker}
                </label>
                <MapPin
                  className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
                  aria-hidden="true"
                />
                <select
                  id="mixlat-hero-city"
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  className="h-12 w-full appearance-none rounded-full border border-outline-strong/60 bg-surface ps-10 pe-9 text-sm font-medium text-ink transition-colors focus:border-ink focus:outline-none sm:w-44"
                >
                  <option value="all">{t.home.allCities}</option>
                  {Object.entries(CITIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v[lang]}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
                  aria-hidden="true"
                />
              </div>

              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-cream transition-colors duration-150 hover:bg-ink-muted whitespace-nowrap"
              >
                {t.home.searchCta}
              </button>
            </form>

            {searchFocused && instantMatches && (
              <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-outline bg-surface p-2 shadow-xl">
                {instantMatches.startups.length === 0 &&
                instantMatches.events.length === 0 &&
                instantMatches.opps.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-ink-subtle">{t.directory.empty}</p>
                ) : (
                  <ul className="divide-y divide-outline">
                    {instantMatches.startups.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onSelectStartup(s);
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-panel"
                        >
                          <span>
                            <span className="block text-sm font-semibold text-ink">
                              {lang === "ar" ? s.nameAr : s.nameEn}
                            </span>
                            <span className="text-xs text-ink-subtle">
                              {txLabel(SECTORS, s.sector, lang)}, {txLabel(CITIES, s.city, lang)}
                            </span>
                          </span>
                          <Arrow className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                    {instantMatches.events.map((ev) => (
                      <li key={ev.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onSelectEvent(ev);
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-panel"
                        >
                          <span>
                            <span className="block text-sm font-semibold text-ink">
                              {lang === "ar" ? ev.titleAr : ev.titleEn}
                            </span>
                            <span className="text-xs text-coral-text">
                              {t.nav.events}, {txLabel(CITIES, ev.city, lang)}
                            </span>
                          </span>
                          <Arrow className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                    {instantMatches.opps.map((op) => (
                      <li key={op.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            onSelectOpportunity(op);
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-panel"
                        >
                          <span>
                            <span className="block text-sm font-semibold text-ink">
                              {lang === "ar" ? op.titleAr : op.titleEn}
                            </span>
                            <span className="text-xs text-ink-subtle">
                              {t.nav.opportunities}, {op.orgName}
                            </span>
                          </span>
                          <Arrow className="size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <nav aria-label={t.home.popular.replace(":", "")} className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-ink-subtle">{t.home.popular}</span>
            <button
              type="button"
              onClick={() => {
                setDirectoryQuery("");
                setDirectorySectorFilter("fintech");
                setDirectoryCityFilter("baghdad");
                setActiveTab("startups");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-8 items-center rounded-full border border-outline bg-surface px-3 font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
            >
              {t.home.popularLinks.fintechBaghdad}
            </button>
            <button
              type="button"
              onClick={() => {
                setOppCategoryFilter("grant");
                setOppWindowFilter("all");
                setActiveTab("opportunities");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-8 items-center rounded-full border border-outline bg-surface px-3 font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
            >
              {t.home.popularLinks.grants}
            </button>
            <button
              type="button"
              onClick={() => {
                setDirectoryQuery("");
                setDirectorySectorFilter("all");
                setDirectoryCityFilter("erbil");
                setActiveTab("startups");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-8 items-center rounded-full border border-outline bg-surface px-3 font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
            >
              {t.home.popularLinks.erbil}
            </button>
            <button
              type="button"
              onClick={() => {
                setOppCategoryFilter("all");
                setOppWindowFilter("30");
                setActiveTab("opportunities");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="inline-flex min-h-8 items-center rounded-full border border-outline bg-surface px-3 font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink"
            >
              {t.home.popularLinks.closingSoon}
            </button>
          </nav>
        </div>

        {/* Right: Coming up on Mixlat dark board */}
        <aside aria-labelledby="board-title" className="min-w-0 lg:col-span-5">
          <div className="rounded-3xl bg-ink p-6 text-cream sm:p-8">
            <h2 id="board-title" className="text-xl font-semibold">
              {t.home.boardTitle}
            </h2>

            {board.length > 0 ? (
              <ol className="mt-4 divide-y divide-cream/15">
                {board.map((item, idx) => {
                  const d = new Date(item.date);
                  const dayNum = new Intl.NumberFormat(loc).format(d.getDate());
                  const monthShort = new Intl.DateTimeFormat(loc, { month: "short" }).format(d);
                  const fullDate = new Intl.DateTimeFormat(loc, { day: "numeric", month: "long" }).format(d);
                  return (
                    <li
                      key={item.key}
                      className="board-row"
                      style={{ "--i": idx } as React.CSSProperties}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          item.kind === "event"
                            ? onSelectEvent(item.event)
                            : onSelectOpportunity(item.opp)
                        }
                        className="group flex w-full items-center gap-4 py-3 text-start"
                      >
                        <span
                          className={`flex shrink-0 flex-col items-center leading-none ${
                            lang === "ar" ? "w-20" : "w-12"
                          }`}
                          aria-hidden="true"
                        >
                          <span className="text-[28px] font-semibold tabular-nums text-coral">
                            {dayNum}
                          </span>
                          <span className="mt-1 whitespace-nowrap text-xs text-cream/70">
                            {monthShort}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base font-semibold group-hover:underline">
                            {item.title}
                          </span>
                          <span className="block truncate text-xs text-cream/70">
                            <span className="sr-only">{fullDate}: </span>
                            {item.detail}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-cream/80">{t.home.boardEmpty}</p>
            )}

            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 border-t border-cream/15 pt-4 text-sm font-semibold">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("events");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                {t.home.boardEvents} <Arrow className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("opportunities");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                {t.home.boardOpps} <Arrow className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
