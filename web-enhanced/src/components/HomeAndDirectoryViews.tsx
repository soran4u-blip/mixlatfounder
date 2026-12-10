import { isOpenOpportunity, isUpcomingEvent } from "../utils/format";
import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import { CITIES, SECTORS, STAGES, txLabel } from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { EventCard, OpportunityCard, StartupCard } from "./EcosystemCards";
import { LivingEcosystemHero } from "./LivingEcosystemHero";
import { CountUp, TOLAN_EASE, TolanReveal } from "./TolansMotion";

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
  const { lang, startups, events, opportunities, setActiveTab } = useEcosystem();
  const t = getDict(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const [collabImgErr, setCollabImgErr] = useState(false);

  const featuredStartups = useMemo(
    () => startups.filter((s) => s.featured || s.verification === "verified").slice(0, 3),
    [startups]
  );
  const futureEvents = [...events].filter(isUpcomingEvent).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const upcomingEvents = futureEvents.slice(0, 2);
  const openOpps = opportunities.filter(isOpenOpportunity).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const activeOpps = openOpps.slice(0, 3);
  const verifiedCount = startups.filter((s) => s.verification === "verified").length;

  const stats = [
    { value: startups.length, label: t.home.stats.startups },
    { value: verifiedCount, label: t.home.stats.verified },
    { value: futureEvents.length, label: t.home.stats.events },
    {
      value: openOpps.length,
      label: t.home.stats.opportunities,
    },
  ];

  const localeStr = lang === "ar" ? "ar-IQ" : "en-US";

  return (
    <>
      <LivingEcosystemHero
        onSelectStartup={onSelectStartup}
        onSelectEvent={onSelectEvent}
        onSelectOpportunity={onSelectOpportunity}
      />

      {/* Full-width 4-column Key Numbers Strip */}
      <section aria-label={t.ui.metrics} className="border-b border-outline bg-surface-subtle">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-4 py-12 text-center sm:px-8 lg:grid-cols-4">
          {stats.map((item, idx) => (
            <TolanReveal key={item.label} delay={idx * 0.06}>
              <div className="flex flex-col items-center">
                <dd className="text-4xl font-semibold tracking-tight text-ink tabular-nums sm:text-5xl">
                  <CountUp value={item.value} locale={localeStr} />
                </dd>
                <dt className="mt-2 text-sm font-medium text-ink-muted">{item.label}</dt>
              </div>
            </TolanReveal>
          ))}
        </dl>
      </section>

      {/* Verified Startups Grid */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <TolanReveal className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {t.home.featuredTitle}
            </h2>
            <p className="mt-2 text-base text-ink-muted">{t.home.featuredSub}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab("startups");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline whitespace-nowrap"
          >
            {t.home.seeAll}
            <Arrow className="size-4" aria-hidden="true" />
          </button>
        </TolanReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {featuredStartups.map((st, idx) => (
            <TolanReveal key={st.id} delay={idx * 0.07}>
              <StartupCard startup={st} onSelect={onSelectStartup} />
            </TolanReveal>
          ))}
        </div>
      </section>

      {/* Editorial Photography Split: Built to Amplify Iraq's Hubs */}
      <section className="border-y border-outline bg-panel/60">
        <div className="mx-auto grid max-w-7xl items-stretch gap-8 px-4 py-20 sm:px-8 lg:grid-cols-12">
          <TolanReveal className="lg:col-span-6">
            <div className="h-full min-h-[280px] overflow-hidden rounded-3xl border border-outline bg-surface">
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
          </TolanReveal>
          <TolanReveal delay={0.08} className="flex flex-col justify-center lg:col-span-6 lg:ps-8">
            <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {t.home.editorialSplitTitle}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-muted sm:text-lg">
              {t.home.editorialSplitBody}
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("about");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream transition-transform hover:bg-ink-muted active:scale-[0.98]"
              >
                {t.home.editorialSplitCta}
                <Arrow className="size-4" aria-hidden="true" />
              </button>
            </div>
          </TolanReveal>
        </div>
      </section>

      {/* Upcoming Gatherings */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <TolanReveal className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {t.home.upcomingTitle}
            </h2>
            <p className="mt-2 text-base text-ink-muted">{t.home.upcomingSub}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab("events");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline whitespace-nowrap"
          >
            {t.home.seeAll}
            <Arrow className="size-4" aria-hidden="true" />
          </button>
        </TolanReveal>

        <div className="grid gap-6 md:grid-cols-2">
          {upcomingEvents.map((ev, idx) => (
            <TolanReveal key={ev.id} delay={idx * 0.08}>
              <EventCard event={ev} onSelect={onSelectEvent} showImage />
            </TolanReveal>
          ))}
        </div>
      </section>

      {/* Vetted Opportunities */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 py-20 sm:px-8">
        <TolanReveal className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-normal tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {t.home.latestOppsTitle}
            </h2>
            <p className="mt-2 text-base text-ink-muted">{t.home.latestOppsSub}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab("opportunities");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink underline-offset-4 hover:underline whitespace-nowrap"
          >
            {t.home.seeAll}
            <Arrow className="size-4" aria-hidden="true" />
          </button>
        </TolanReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {activeOpps.map((op, idx) => (
            <TolanReveal key={op.id} delay={idx * 0.07}>
              <OpportunityCard opp={op} onSelect={onSelectOpportunity} />
            </TolanReveal>
          ))}
        </div>
      </section>

      {/* Dual Conversion Panels */}
      <section className="mx-auto max-w-7xl border-t border-outline px-4 pt-20 sm:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <TolanReveal>
            <button
              type="button"
              onClick={() => {
                setActiveTab("workspace");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="group flex h-full w-full items-center justify-between gap-6 rounded-3xl bg-panel p-8 text-start transition-colors hover:bg-coral-tint/60"
            >
              <div>
                <h2 className="text-2xl font-semibold text-ink">{t.home.founderPanelTitle}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {t.home.founderPanelBody}
                </p>
                <span className="mt-4 inline-block text-sm font-semibold text-ink underline-offset-4 group-hover:underline">
                  {t.home.founderPanelCta}
                </span>
              </div>
              <Arrow
                className="size-7 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-1.5 rtl:group-hover:-translate-x-1.5"
                aria-hidden="true"
              />
            </button>
          </TolanReveal>

          <TolanReveal delay={0.08}>
            <button
              type="button"
              onClick={() => {
                setActiveTab("partners");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="group flex h-full w-full items-center justify-between gap-6 rounded-3xl bg-panel p-8 text-start transition-colors hover:bg-coral-tint/60"
            >
              <div>
                <h2 className="text-2xl font-semibold text-ink">{t.home.partnerPanelTitle}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {t.home.partnerPanelBody}
                </p>
                <span className="mt-4 inline-block text-sm font-semibold text-ink underline-offset-4 group-hover:underline">
                  {t.home.partnerPanelCta}
                </span>
              </div>
              <Arrow
                className="size-7 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-1.5 rtl:group-hover:-translate-x-1.5"
                aria-hidden="true"
              />
            </button>
          </TolanReveal>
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
  const { lang, startups, directoryCityFilter, setDirectoryCityFilter, directoryQuery } = useEcosystem();
  const t = getDict(lang);

  const [q, setQ] = useState(directoryQuery);
  const [sector, setSector] = useState("all");
  const [stage, setStage] = useState("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const cityTabs = ["all", "baghdad", "erbil", "basra", "sulaymaniyah", "mosul", "najaf"];

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return startups.filter((s) => {
      if (directoryCityFilter !== "all" && s.city !== directoryCityFilter) return false;
      if (sector !== "all" && s.sector !== sector) return false;
      if (stage !== "all" && s.stage !== stage) return false;
      if (verifiedOnly && s.verification !== "verified") return false;
      if (query) {
        const hay = `${s.nameEn} ${s.nameAr} ${s.taglineEn} ${s.taglineAr} ${s.sector} ${s.city}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [startups, directoryCityFilter, sector, stage, verifiedOnly, q]);

  const resetAll = () => {
    setQ("");
    setDirectoryCityFilter("all");
    setSector("all");
    setStage("all");
    setVerifiedOnly(false);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
          {t.directory.title}
        </h1>
        <p className="mt-3 text-base text-ink-muted sm:text-lg">{t.directory.intro}</p>
      </div>

      {/* Governorate Segmented Tabs with shared layoutId indicator */}
      <div className="mt-8 flex flex-wrap items-center gap-2 rounded-2xl border border-outline bg-surface p-1.5 w-fit">
        {cityTabs.map((c) => {
          const active = directoryCityFilter === c;
          const labelText = c === "all" ? t.home.allCities : txLabel(CITIES, c, lang);
          return (
            <button
              key={c}
              type="button"
              onClick={() => setDirectoryCityFilter(c)}
              className={`relative rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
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
          <Search
            className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.directory.searchLabel}
            aria-label={t.directory.searchLabel}
            className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface ps-10 pe-3 text-sm text-ink"
          />
        </div>

        <select
          value={sector}
          onChange={(e) => setSector(e.target.value)}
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
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              !verifiedOnly ? "bg-panel text-ink" : "text-ink-subtle"
            }`}
          >
            {t.directory.allProfiles}
          </button>
          <button
            type="button"
            onClick={() => setVerifiedOnly(true)}
            className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
              verifiedOnly ? "bg-ink text-cream" : "text-ink-subtle"
            }`}
          >
            {t.directory.verifiedOnly}
          </button>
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
