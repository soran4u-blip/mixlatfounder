import { isOpenOpportunity, isUpcomingEvent, normalizeArabic, formatPluralCount } from "../utils/format";
import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import { CITIES, SECTORS, STAGES, txLabel } from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { EventCard, OpportunityCard, StartupCard } from "./EcosystemCards";
import { LivingEcosystemHero } from "./LivingEcosystemHero";
import { TOLAN_EASE } from "./TolansMotion";

interface HomeAndDirProps {
  onSelectStartup: (s: Startup) => void;
  onSelectEvent: (e: EventItem) => void;
  onSelectOpportunity: (o: Opportunity) => void;
}

export function HomeView({
  onSelectStartup,
  onSelectEvent,
  onSelectOpportunity,
}: HomeAndDirProps) {
  const {
    lang,
    startups,
    events,
    opportunities,
    setActiveTab,
    setWorkspaceSubTab,
    setOppCategoryFilter,
    setOppWindowFilter,
  } = useEcosystem();
  const t = getDict(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const [collabImgErr, setCollabImgErr] = useState(false);

  const featuredStartups = useMemo(
    () => startups.filter((s) => s.featured || s.verification === "verified").slice(0, 3),
    [startups]
  );
  const upcomingEvents = useMemo(
    () =>
      [...events]
        .filter(isUpcomingEvent)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 2),
    [events]
  );
  const activeOpps = useMemo(
    () =>
      [...opportunities]
        .filter(isOpenOpportunity)
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 3),
    [opportunities]
  );

  const routes = [
    {
      key: "founder",
      ...t.home.routes.founder,
      action: () => {
        setWorkspaceSubTab("submit");
        setActiveTab("workspace");
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    },
    {
      key: "investor",
      ...t.home.routes.investor,
      action: () => {
        setWorkspaceSubTab("investor");
        setActiveTab("workspace");
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    },
    {
      key: "talent",
      ...t.home.routes.talent,
      action: () => {
        setOppCategoryFilter("job");
        setOppWindowFilter("all");
        setActiveTab("opportunities");
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    },
    {
      key: "partner",
      ...t.home.routes.partner,
      action: () => {
        setActiveTab("partners");
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    },
  ];

  const sectionHead = (title: string, onSeeAll: () => void) => (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
        {title}
      </h2>
      <button
        type="button"
        onClick={() => {
          onSeeAll();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink hover:underline whitespace-nowrap"
      >
        {t.home.seeAll}
        <Arrow className="size-4" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <>
      <LivingEcosystemHero
        onSelectStartup={onSelectStartup}
        onSelectEvent={onSelectEvent}
        onSelectOpportunity={onSelectOpportunity}
      />

      {/* Four clear paths by audience */}
      <section aria-labelledby="routes-title" className="mx-auto max-w-7xl px-4 py-14 sm:px-8 lg:py-16">
        <h2 id="routes-title" className="text-2xl font-normal tracking-tight text-ink sm:text-3xl">
          {t.home.routesTitle}
        </h2>
        <ul className="mt-7 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {routes.map((r) => (
            <li key={r.key} className="flex flex-col border-t-2 border-ink pt-4">
              <h3 className="text-lg font-semibold text-ink">{r.title}</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-muted">{r.body}</p>
              <button
                type="button"
                onClick={r.action}
                className="mt-4 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4 hover:decoration-ink"
              >
                {r.cta} <Arrow className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Verified Startups Grid */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 py-14 sm:px-8 lg:py-16">
        {sectionHead(t.home.featuredTitle, () => setActiveTab("startups"))}
        {featuredStartups.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-3">
            {featuredStartups.map((st) => (
              <StartupCard key={st.id} startup={st} onSelect={onSelectStartup} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-outline-strong bg-surface p-10 text-center text-sm text-ink-muted">
            {t.directory.empty}
          </div>
        )}
      </section>

      {/* Upcoming Gatherings */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 py-14 sm:px-8 lg:py-16">
        {sectionHead(t.home.upcomingTitle, () => setActiveTab("events"))}
        {upcomingEvents.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2">
            {upcomingEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} onSelect={onSelectEvent} showImage />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-outline-strong bg-surface p-10 text-center text-sm text-ink-muted">
            {t.events.empty}
          </div>
        )}
      </section>

      {/* Vetted Opportunities */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 py-14 sm:px-8 lg:py-16">
        {sectionHead(t.home.latestOppsTitle, () => setActiveTab("opportunities"))}
        {activeOpps.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-3">
            {activeOpps.map((op) => (
              <OpportunityCard key={op.id} opp={op} onSelect={onSelectOpportunity} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-outline-strong bg-surface p-10 text-center text-sm text-ink-muted">
            {t.opportunities.empty}
          </div>
        )}
      </section>

      {/* Editorial Photography Split: Built to Amplify Iraq's Hubs */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 py-14 sm:px-8 lg:py-16">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-panel lg:col-span-6">
            {!collabImgErr ? (
              <img
                loading="lazy"
                decoding="async"
                src="/src/assets/images/mixlat_founders_collaboration_1796931696307.webp"
                alt={t.ui.collabAlt}
                referrerPolicy="no-referrer"
                onError={() => setCollabImgErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-panel p-8 text-center text-ink-muted">
                {t.brand.tagline}
              </div>
            )}
          </div>
          <div className="lg:col-span-6 lg:ps-8">
            <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {t.home.editorialSplitTitle}
            </h2>
            <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-ink-muted sm:text-lg">
              {t.home.editorialSplitBody}
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("about");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream transition-colors hover:bg-ink-muted"
              >
                {t.home.editorialSplitCta}
                <Arrow className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export function DirectoryView({
  onSelectStartup,
}: {
  onSelectStartup: (s: Startup) => void;
}) {
  const {
    lang,
    startups,
    directoryCityFilter,
    setDirectoryCityFilter,
    directorySectorFilter,
    setDirectorySectorFilter,
    directoryQuery,
    setDirectoryQuery,
  } = useEcosystem();
  const t = getDict(lang);

  const [stage, setStage] = useState("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [raisingOnly, setRaisingOnly] = useState(false);
  const [sort, setSort] = useState<"recommended" | "recent" | "name">("recommended");

  const cityTabs = ["all", "baghdad", "erbil", "basra", "sulaymaniyah", "mosul", "najaf"];

  const filtered = useMemo(() => {
    const query = normalizeArabic(directoryQuery.trim());
    const matches = startups.filter((s) => {
      if (directoryCityFilter !== "all" && s.city !== directoryCityFilter) return false;
      if (directorySectorFilter !== "all" && s.sector !== directorySectorFilter) return false;
      if (stage !== "all" && s.stage !== stage) return false;
      if (verifiedOnly && s.verification !== "verified") return false;
      if (raisingOnly && s.fundraising !== "raising") return false;
      if (query) {
        const hay = normalizeArabic(
          `${s.nameEn} ${s.nameAr} ${s.taglineEn} ${s.taglineAr} ${s.sector} ${s.city}`
        );
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (sort === "name") {
      return [...matches].sort((a, b) =>
        (lang === "ar" ? a.nameAr : a.nameEn).localeCompare(
          lang === "ar" ? b.nameAr : b.nameEn,
          lang === "ar" ? "ar" : "en"
        )
      );
    }
    if (sort === "recent") {
      return [...matches].sort((a, b) => {
        const av = a.verification === "verified" ? 1 : 0;
        const bv = b.verification === "verified" ? 1 : 0;
        if (av !== bv) return bv - av;
        return b.foundedYear - a.foundedYear;
      });
    }
    return [...matches].sort((a, b) => {
      const af = a.featured ? 1 : 0;
      const bf = b.featured ? 1 : 0;
      if (af !== bf) return bf - af;
      const av = a.verification === "verified" ? 1 : 0;
      const bv = b.verification === "verified" ? 1 : 0;
      return bv - av;
    });
  }, [startups, directoryCityFilter, directorySectorFilter, stage, verifiedOnly, raisingOnly, directoryQuery, sort, lang]);

  const hasFilters =
    Boolean(directoryQuery.trim()) ||
    directoryCityFilter !== "all" ||
    directorySectorFilter !== "all" ||
    stage !== "all" ||
    verifiedOnly ||
    raisingOnly;

  const resetAll = () => {
    setDirectoryQuery("");
    setDirectoryCityFilter("all");
    setDirectorySectorFilter("all");
    setStage("all");
    setVerifiedOnly(false);
    setRaisingOnly(false);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
          {t.directory.title}
        </h1>
        <p className="mt-3 text-base text-ink-muted sm:text-lg">{t.directory.intro}</p>
      </div>

      {/* Governorate Segmented Tabs with horizontal scroll fallback on narrow mobile */}
      <div className="mt-8 flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto rounded-2xl border border-outline bg-surface p-1.5 sm:w-fit sm:flex-wrap">
        {cityTabs.map((c) => {
          const active = directoryCityFilter === c;
          const labelText = c === "all" ? t.home.allCities : txLabel(CITIES, c, lang);
          return (
            <button
              key={c}
              type="button"
              onClick={() => setDirectoryCityFilter(c)}
              className={`relative min-h-9 shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? "text-cream" : "text-ink-muted hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="directory-city-pill"
                  transition={{ duration: 0.22, ease: TOLAN_EASE }}
                  className="absolute inset-0 rounded-xl bg-ink"
                />
              )}
              <span className="relative z-10">{labelText}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Faceted Filters */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <label htmlFor="dir-search" className="sr-only">{t.directory.searchLabel}</label>
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            id="dir-search"
            type="search"
            value={directoryQuery}
            onChange={(e) => setDirectoryQuery(e.target.value)}
            placeholder={t.directory.searchHint}
            className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface ps-10 pe-3 text-sm text-ink"
          />
        </div>

        <select
          value={directorySectorFilter}
          onChange={(e) => setDirectorySectorFilter(e.target.value)}
          aria-label={t.directory.allSectors}
          className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
        >
          <option value="all">{t.directory.allSectors}</option>
          {Object.entries(SECTORS).map(([k, v]) => (
            <option key={k} value={k}>
              {v[lang]}
            </option>
          ))}
        </select>

        <select
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          aria-label={t.directory.allStages}
          className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
        >
          <option value="all">{t.directory.allStages}</option>
          {Object.entries(STAGES)
            .filter(([k]) => k !== "any")
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v[lang]}
              </option>
            ))}
        </select>

        <div className="flex items-center rounded-xl border border-outline bg-surface p-1">
          <button
            type="button"
            onClick={() => setVerifiedOnly(false)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              !verifiedOnly ? "bg-panel text-ink" : "text-ink-subtle"
            }`}
          >
            {t.directory.allProfiles}
          </button>
          <button
            type="button"
            onClick={() => setVerifiedOnly(true)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              verifiedOnly ? "bg-ink text-cream" : "text-ink-subtle"
            }`}
          >
            {t.directory.verifiedOnly}
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-ink-subtle tabular-nums">
            {formatPluralCount(filtered.length, lang, t.directory.countPlural)}
          </span>
          <button
            type="button"
            aria-pressed={raisingOnly}
            onClick={() => setRaisingOnly((v) => !v)}
            className={`inline-flex h-9 items-center rounded-full border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              raisingOnly
                ? "border-coral bg-coral text-cream"
                : "border-outline-strong/60 bg-surface text-ink-muted hover:border-ink hover:text-ink"
            }`}
          >
            {t.directory.raisingOnly}
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={resetAll}
              className="text-xs font-semibold text-coral-text underline-offset-4 hover:underline whitespace-nowrap"
            >
              {t.directory.resetFilters}
            </button>
          )}
        </div>
        <div className="ms-auto flex items-center gap-2">
          <label htmlFor="dir-sort" className="text-xs font-medium text-ink-subtle">
            {t.directory.sortBy}
          </label>
          <select
            id="dir-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as "recommended" | "recent" | "name")}
            className="h-9 rounded-xl border border-outline-strong/60 bg-surface px-3 text-xs font-semibold text-ink"
          >
            <option value="recommended">{t.directory.sortRecommended}</option>
            <option value="recent">{t.directory.sortRecent}</option>
            <option value="name">{t.directory.sortName}</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl border border-dashed border-outline-strong bg-surface p-12 text-center">
          <p className="text-base text-ink-muted">{t.directory.empty}</p>
          <button
            type="button"
            onClick={resetAll}
            className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream"
          >
            {t.directory.resetFilters}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <StartupCard key={s.id} startup={s} onSelect={onSelectStartup} />
          ))}
        </div>
      )}
    </section>
  );
}
