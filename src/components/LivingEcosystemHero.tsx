import React, { useMemo, useRef, useState } from "react";
import { isOpenOpportunity, isUpcomingEvent, normalizeArabic } from "../utils/format";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Globe, MapPin, Rocket, Search } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import { CITIES, SECTORS, txLabel } from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { TOLAN_EASE } from "./TolansMotion";

interface LivingHeroProps {
  onSelectStartup: (s: Startup) => void;
  onSelectEvent: (e: EventItem) => void;
  onSelectOpportunity: (o: Opportunity) => void;
}

const CITY_ORBIT = [
  { key: "baghdad", x: 18, y: 26 },
  { key: "erbil", x: 80, y: 24 },
  { key: "basra", x: 78, y: 74 },
  { key: "sulaymaniyah", x: 20, y: 74 },
  { key: "mosul", x: 50, y: 10 },
  { key: "najaf", x: 50, y: 89 },
] as const;

export function LivingEcosystemHero({
  onSelectStartup,
  onSelectEvent,
  onSelectOpportunity,
}: LivingHeroProps) {
  const {
    lang,
    toggleLang,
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
  const reduced = useReducedMotion();
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const [query, setQuery] = useState("");
  const [heroCity, setHeroCity] = useState("all");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeCity, setActiveCity] = useState<string>("baghdad");

  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start start", "end start"],
  });
  const wordmarkY = useTransform(scrollYProgress, [0, 1], [0, 36]);
  const orbitY = useTransform(scrollYProgress, [0, 1], [0, -24]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const tiltX = useSpring(rawX, { stiffness: 130, damping: 18 });
  const tiltY = useSpring(rawY, { stiffness: 130, damping: 18 });

  const handleOrbitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 28;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 28;
    rawX.set(nx);
    rawY.set(ny);
  };

  const handleOrbitPointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const citySummary = useMemo(() => {
    const cityStartups = startups.filter((s) => s.city === activeCity);
    const cityEvents = events.filter((e) => e.city === activeCity && isUpcomingEvent(e));
    return {
      cityName: txLabel(CITIES, activeCity, lang),
      startups: cityStartups,
      eventCount: cityEvents.length,
    };
  }, [activeCity, startups, events, lang]);

  const eventCountText = (n: number) => {
    const cat = new Intl.PluralRules(lang === "ar" ? "ar-IQ" : "en").select(n);
    const forms = t.home.cityEvents as Record<string, string>;
    const template = forms[cat] ?? forms.other;
    return template.replace("{n}", new Intl.NumberFormat(lang === "ar" ? "ar-IQ" : "en-US").format(n));
  };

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

  const handleJumpToCity = (cityKey: string) => {
    setDirectorySectorFilter("all");
    setDirectoryCityFilter(cityKey);
    setActiveTab("startups");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDirectoryQuery(query.trim());
    setDirectoryCityFilter(heroCity);
    setDirectorySectorFilter("all");
    setActiveTab("startups");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const isSearching = searchFocused || query.trim().length > 0;

  return (
    <section
      ref={stageRef}
      className="relative overflow-hidden border-b border-outline pb-16 pt-6 lg:pb-24 lg:pt-8"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8">
          <p className="text-sm font-medium text-ink-muted">{t.brand.positioning}</p>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-outline-strong/40 bg-surface px-4 py-1.5 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-panel whitespace-nowrap shrink-0"
          >
            <Globe className="size-4 text-coral-text" aria-hidden="true" />
            <span>{t.nav.switchLang}</span>
          </button>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            <motion.div
              style={reduced ? undefined : { y: wordmarkY }}
              initial={reduced ? undefined : { opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: TOLAN_EASE }}
            >
              <p className="wordmark-display select-none text-ink">
                {t.brand.name}
                <span className="text-coral">.</span>
              </p>
            </motion.div>

            <motion.h1
              initial={reduced ? undefined : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1, ease: TOLAN_EASE }}
              className="mt-6 max-w-2xl text-3xl font-normal leading-tight tracking-tight text-ink sm:text-4xl lg:text-[44px] lg:leading-[1.12] [text-wrap:balance]"
            >
              {t.home.heroTitle}
            </motion.h1>

            <motion.p
              initial={reduced ? undefined : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18, ease: TOLAN_EASE }}
              className="mt-4 max-w-[36rem] text-base leading-relaxed text-ink-muted sm:text-lg"
            >
              {t.home.heroBody}
            </motion.p>

            {/* Instant Ecosystem Search with City Picker */}
            <div className="relative mt-8 max-w-[42rem]">
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col gap-3 sm:flex-row"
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
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.home.searchPlaceholder}
                    className="h-12 w-full rounded-full border border-outline-strong/60 bg-surface ps-12 pe-4 text-base text-ink placeholder:text-ink-subtle transition-colors focus:border-ink focus:outline-none"
                  />
                </div>
                <div className="relative shrink-0">
                  <label htmlFor="mixlat-hero-city" className="sr-only">
                    {t.home.cityPicker}
                  </label>
                  <select
                    id="mixlat-hero-city"
                    value={heroCity}
                    onChange={(e) => setHeroCity(e.target.value)}
                    className="h-12 w-full appearance-none rounded-full border border-outline-strong/60 bg-surface ps-4 pe-9 text-sm font-medium text-ink transition-colors focus:border-ink focus:outline-none sm:w-auto"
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
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-7 text-sm font-medium text-cream transition-transform duration-150 hover:bg-ink-muted active:scale-[0.98] whitespace-nowrap"
                >
                  {t.home.searchCta}
                  <Arrow className="size-4" aria-hidden="true" />
                </button>
              </form>

              <AnimatePresence>
                {searchFocused && instantMatches && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.16, ease: TOLAN_EASE }}
                    className="absolute start-0 end-0 top-14 z-30 rounded-2xl border border-outline bg-surface p-3 shadow-xl"
                  >
                    {instantMatches.startups.length === 0 &&
                    instantMatches.events.length === 0 &&
                    instantMatches.opps.length === 0 ? (
                      <p className="px-3 py-2 text-sm text-ink-subtle">{t.directory.empty}</p>
                    ) : (
                      <div className="divide-y divide-outline">
                        {instantMatches.startups.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onMouseDown={() => onSelectStartup(s)}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-sm font-semibold text-ink">
                                {lang === "ar" ? s.nameAr : s.nameEn}
                              </p>
                              <p className="text-xs text-ink-subtle">
                                {txLabel(SECTORS, s.sector, lang)} · {txLabel(CITIES, s.city, lang)}
                              </p>
                            </div>
                            <Arrow className="size-4 text-ink-subtle" aria-hidden="true" />
                          </button>
                        ))}
                        {instantMatches.events.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onMouseDown={() => onSelectEvent(ev)}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-sm font-semibold text-ink">
                                {lang === "ar" ? ev.titleAr : ev.titleEn}
                              </p>
                              <p className="text-xs text-coral-text">
                                {t.nav.events} · {txLabel(CITIES, ev.city, lang)}
                              </p>
                            </div>
                            <Arrow className="size-4 text-ink-subtle" aria-hidden="true" />
                          </button>
                        ))}
                        {instantMatches.opps.map((op) => (
                          <button
                            key={op.id}
                            type="button"
                            onMouseDown={() => onSelectOpportunity(op)}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-sm font-semibold text-ink">
                                {lang === "ar" ? op.titleAr : op.titleEn}
                              </p>
                              <p className="text-xs text-ink-subtle">
                                {t.nav.opportunities} · {op.orgName}
                              </p>
                            </div>
                            <Arrow className="size-4 text-ink-subtle" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Popular Ecosystem Shortcuts */}
            <nav aria-label={t.home.popular} className="mt-4 flex flex-wrap items-center gap-2 text-xs">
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

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("workspace")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-outline-strong/50 bg-surface px-5 py-2 text-sm font-medium text-ink transition-colors duration-150 hover:border-ink hover:bg-panel whitespace-nowrap"
              >
                <Rocket className="size-4 text-coral-text" aria-hidden="true" />
                {t.home.primaryCta}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2 text-sm font-medium text-ink-muted transition-colors duration-150 hover:bg-panel hover:text-ink whitespace-nowrap"
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                {t.home.secondaryCta}
              </button>
            </div>
          </div>

          {/* Right Column: Interactive 6-Governorate Iraq Ecosystem Orbit */}
          <motion.div
            style={reduced ? undefined : { y: orbitY }}
            className="min-w-0 lg:col-span-5"
          >
            <div
              onPointerMove={handleOrbitPointerMove}
              onPointerLeave={handleOrbitPointerLeave}
              className="relative flex flex-col justify-between rounded-3xl border border-outline bg-surface p-6 shadow-sm"
            >
              <div className="flex items-center justify-between gap-4 pb-4">
                <span className="text-xs font-medium text-ink-subtle">
                  {t.home.orbitHint}
                </span>
                <button
                  type="button"
                  onClick={() => handleJumpToCity(activeCity)}
                  className="text-xs font-semibold text-coral-text underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  {citySummary.cityName} <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
                </button>
              </div>

              <div className="relative mx-auto aspect-square w-[86%] max-w-[350px] sm:w-full">
                <svg
                  viewBox="0 0 340 340"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  <circle
                    cx="170"
                    cy="170"
                    r="146"
                    fill="none"
                    stroke="#E3E1D6"
                    strokeWidth="1"
                    strokeDasharray="4 6"
                  />
                  <circle cx="170" cy="170" r="94" fill="none" stroke="#E3E1D6" strokeWidth="1" />
                  <circle cx="170" cy="170" r="48" fill="#FDE4D6" fillOpacity="0.45" />
                </svg>

                {/* Central Tactile Mixlat Emblem reacting once on interaction (WCAG 2.2.2) */}
                <motion.div
                  style={reduced ? undefined : { x: tiltX, y: tiltY }}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                >
                  <motion.div
                    key={activeCity}
                    animate={
                      reduced
                        ? undefined
                        : isSearching
                        ? { scale: 1.08, rotate: 6 }
                        : { scale: [1, 1.06, 1], rotate: [0, 3, 0] }
                    }
                    transition={
                      isSearching
                        ? { type: "spring", stiffness: 280, damping: 18 }
                        : { duration: 0.6, ease: "easeInOut" }
                    }
                    className="flex size-24 items-center justify-center rounded-[26px] bg-ink shadow-md"
                  >
                    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <rect x="3" y="3" width="8" height="8" rx="2.5" fill="#FF5A1F" />
                      <rect x="13" y="3" width="8" height="8" rx="4" fill="#F4F2E7" />
                      <rect x="3" y="13" width="8" height="8" rx="4" fill="#F4F2E7" fillOpacity="0.72" />
                      <rect x="13" y="13" width="8" height="8" rx="2.5" fill="#FF5A1F" />
                    </svg>
                  </motion.div>
                </motion.div>

                {CITY_ORBIT.map((node) => {
                  const isActive = activeCity === node.key;
                  const count = startups.filter((s) => s.city === node.key).length;
                  return (
                    <motion.button
                      key={node.key}
                      type="button"
                      onClick={() => setActiveCity(node.key)}
                      onMouseEnter={() => setActiveCity(node.key)}
                      aria-pressed={isActive}
                      initial={false}
                      animate={
                        reduced
                          ? undefined
                          : { y: isActive ? -3 : 0, scale: isActive ? 1.06 : 1 }
                      }
                      transition={{ type: "spring", stiffness: 320, damping: 22 }}
                      style={{
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                      className={`absolute flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? "z-20 border-ink bg-ink text-cream shadow-md"
                          : "z-10 border-outline bg-cream text-ink hover:border-ink/60"
                      }`}
                    >
                      <MapPin
                        className={`size-3 ${isActive ? "text-coral" : "text-ink-subtle"}`}
                        aria-hidden="true"
                      />
                      <span>{txLabel(CITIES, node.key, lang)}</span>
                      <span
                        className={`tabular-nums ${
                          isActive ? "text-coral-border" : "text-ink-subtle"
                        }`}
                      >
                        {count}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-2xl border border-outline bg-cream/70 p-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeCity}
                    initial={reduced ? undefined : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: TOLAN_EASE }}
                    className="flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {citySummary.cityName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-muted">
                        {citySummary.startups.length > 0
                          ? citySummary.startups
                              .slice(0, 2)
                              .map((s) => (lang === "ar" ? s.nameAr : s.nameEn))
                              .join(" · ")
                          : txLabel(CITIES, activeCity, lang)}
                        {citySummary.eventCount > 0 &&
                          ` · ${eventCountText(citySummary.eventCount)}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleJumpToCity(activeCity)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-panel px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-cream whitespace-nowrap"
                    >
                      {t.home.seeAll}
                      <Arrow className="size-3.5" aria-hidden="true" />
                    </button>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
