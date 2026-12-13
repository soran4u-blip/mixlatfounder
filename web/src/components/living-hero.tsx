"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, Rocket, Search } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import { CITIES, SECTORS, label } from "@/lib/taxonomy";
import { TOLAN_EASE } from "@/components/motion";

export type HeroStartupItem = {
  id: number;
  slug: string;
  name_en: string;
  name_ar: string | null;
  tagline_en: string;
  tagline_ar: string | null;
  city: string;
  sector: string;
};

export type HeroEventItem = {
  id: number;
  slug: string;
  title_en: string;
  title_ar: string | null;
  city: string;
};

export type HeroOppItem = {
  id: number;
  title_en: string;
  title_ar: string | null;
  org_name: string;
  apply_mode?: string;
  apply_url: string;
};

const CITY_ORBIT = [
  { key: "baghdad", x: 18, y: 26 },
  { key: "erbil", x: 80, y: 24 },
  { key: "basra", x: 78, y: 74 },
  { key: "sulaymaniyah", x: 20, y: 74 },
  { key: "mosul", x: 50, y: 10 },
  { key: "najaf", x: 50, y: 89 },
] as const;

export function LivingHero({
  lang,
  startups,
  events,
  opportunities,
}: {
  lang: Locale;
  startups: HeroStartupItem[];
  events: HeroEventItem[];
  opportunities: HeroOppItem[];
}) {
  const t = getDictionary(lang);
  const reduced = useReducedMotion();
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;

  const [query, setQuery] = useState("");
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
    const cityEvents = events.filter((e) => e.city === activeCity);
    return {
      cityName: label(CITIES, activeCity, lang),
      startups: cityStartups,
      eventCount: cityEvents.length,
    };
  }, [activeCity, startups, events, lang]);

  const instantMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const matchedStartups = startups
      .filter(
        (s) =>
          s.name_en.toLowerCase().includes(q) ||
          (s.name_ar ?? "").includes(q) ||
          s.tagline_en.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.sector.toLowerCase().includes(q),
      )
      .slice(0, 3);
    const matchedEvents = events
      .filter(
        (e) =>
          e.title_en.toLowerCase().includes(q) ||
          (e.title_ar ?? "").includes(q) ||
          e.city.toLowerCase().includes(q),
      )
      .slice(0, 2);
    const matchedOpps = opportunities
      .filter(
        (o) =>
          o.title_en.toLowerCase().includes(q) ||
          (o.title_ar ?? "").includes(q) ||
          o.org_name.toLowerCase().includes(q),
      )
      .slice(0, 2);
    return { startups: matchedStartups, events: matchedEvents, opps: matchedOpps };
  }, [query, startups, events, opportunities]);

  const isSearching = searchFocused || query.trim().length > 0;

  return (
    <section
      ref={stageRef}
      className="relative overflow-hidden border-b border-outline pb-16 pt-6 lg:pb-24 lg:pt-8"
    >
      <div className="container-page">
        <div className="pb-6">
          <p className="text-label-lg font-medium text-on-surface-muted">{t.brand.positioning}</p>
        </div>

        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <motion.div
              style={reduced ? undefined : { y: wordmarkY }}
              initial={reduced ? undefined : { opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: TOLAN_EASE }}
            >
              <p className="wordmark-display select-none text-on-surface">
                {t.brand.name}
                <span className="text-vibrant-coral">.</span>
              </p>
            </motion.div>

            <motion.h1
              initial={reduced ? undefined : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1, ease: TOLAN_EASE }}
              className="mt-6 max-w-2xl font-headline text-3xl font-normal leading-tight tracking-tight text-on-surface sm:text-4xl lg:text-[44px] lg:leading-[1.12] text-balance"
            >
              {t.home.heroTitle}
            </motion.h1>

            <motion.p
              initial={reduced ? undefined : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.18, ease: TOLAN_EASE }}
              className="mt-4 max-w-xl text-body-lg text-on-surface-muted text-pretty"
            >
              {t.home.heroBody}
            </motion.p>

            <div className="relative mt-8 max-w-xl">
              <form
                action={`/${lang}/startups`}
                method="GET"
                className="flex flex-col gap-3 sm:flex-row"
                role="search"
              >
                <label htmlFor="mixlat-hero-search" className="sr-only">
                  {t.home.searchPlaceholder}
                </label>
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-on-surface-subtle"
                    aria-hidden="true"
                  />
                  <input
                    id="mixlat-hero-search"
                    name="q"
                    type="search"
                    value={query}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.home.searchPlaceholder}
                    className="h-12 w-full rounded-full border border-outline-strong/60 bg-surface ps-12 pe-4 text-body-md text-on-surface placeholder:text-on-surface-subtle transition-colors focus:border-on-surface focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="btn-primary h-12 px-7"
                >
                  {t.home.search}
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
                      <p className="px-3 py-2 text-body-md text-on-surface-subtle">{t.common.noResults}</p>
                    ) : (
                      <div className="divide-y divide-outline">
                        {instantMatches.startups.map((s) => (
                          <Link
                            key={s.id}
                            href={`/${lang}/startups/${s.slug}`}
                            onMouseDown={(e) => e.preventDefault()}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-label-lg font-semibold text-on-surface">
                                {lang === "ar" && s.name_ar ? s.name_ar : s.name_en}
                              </p>
                              <p className="text-label-md text-on-surface-subtle">
                                {label(SECTORS, s.sector, lang)} · {label(CITIES, s.city, lang)}
                              </p>
                            </div>
                            <Arrow className="size-4 text-on-surface-subtle" aria-hidden="true" />
                          </Link>
                        ))}
                        {instantMatches.events.map((ev) => (
                          <Link
                            key={ev.id}
                            href={`/${lang}/events/${ev.slug}`}
                            onMouseDown={(e) => e.preventDefault()}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-label-lg font-semibold text-on-surface">
                                {lang === "ar" && ev.title_ar ? ev.title_ar : ev.title_en}
                              </p>
                              <p className="text-label-md text-coral-text">
                                {t.nav.events} · {label(CITIES, ev.city, lang)}
                              </p>
                            </div>
                            <Arrow className="size-4 text-on-surface-subtle" aria-hidden="true" />
                          </Link>
                        ))}
                        {instantMatches.opps.map((op) => (
                          <Link
                            key={op.id}
                            href={op.apply_mode === "native" ? `/${lang}/opportunities/${op.id}/apply` : `/${lang}/opportunities`}
                            onMouseDown={(e) => e.preventDefault()}
                            className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start transition-colors hover:bg-panel"
                          >
                            <div>
                              <p className="text-label-lg font-semibold text-on-surface">
                                {lang === "ar" && op.title_ar ? op.title_ar : op.title_en}
                              </p>
                              <p className="text-label-md text-on-surface-subtle">
                                {t.nav.opportunities} · {op.org_name}
                              </p>
                            </div>
                            <Arrow className="size-4 text-on-surface-subtle" aria-hidden="true" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href={`/${lang}/account/startups/new`} className="btn-primary min-h-11">
                <Rocket className="size-4 text-vibrant-coral" aria-hidden="true" />
                {t.home.founderCta}
              </Link>
              <Link href={`/${lang}/events`} className="btn-teal min-h-11">
                <CalendarDays className="size-4" aria-hidden="true" />
                {t.nav.events}
              </Link>
            </div>
          </div>

          <motion.div
            style={reduced ? undefined : { y: orbitY }}
            onPointerMove={handleOrbitPointerMove}
            onPointerLeave={handleOrbitPointerLeave}
            className="relative lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-3xl border border-outline bg-surface p-6 sm:p-7">
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-label-md font-medium text-on-surface-subtle">{t.home.orbitHint}</p>
                <Link
                  href={`/${lang}/startups?city=${activeCity}`}
                  className="text-label-md font-semibold text-coral-text underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                >
                  {citySummary.cityName} <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
                </Link>
              </div>

              <div className="relative mx-auto aspect-square w-full max-w-[350px]">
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
                        : { scale: [1, 1.045, 1], rotate: [0, 2, -2, 0] }
                    }
                    transition={
                      isSearching
                        ? { type: "spring", stiffness: 280, damping: 18 }
                        : { duration: 7, repeat: Infinity, ease: "easeInOut" }
                    }
                    className="flex size-24 items-center justify-center rounded-[26px] bg-on-surface shadow-md"
                  >
                    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <motion.rect
                        x="3"
                        y="3"
                        width="8"
                        height="8"
                        rx="2.5"
                        fill="#FF5A1F"
                        animate={reduced ? undefined : { scale: [1, 0.9, 1] }}
                        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                      />
                      <rect x="13" y="3" width="8" height="8" rx="4" fill="#F4F2E7" />
                      <rect x="3" y="13" width="8" height="8" rx="4" fill="#F4F2E7" fillOpacity="0.72" />
                      <motion.rect
                        x="13"
                        y="13"
                        width="8"
                        height="8"
                        rx="2.5"
                        fill="#FF5A1F"
                        animate={reduced ? undefined : { scale: [1, 0.9, 1] }}
                        transition={{ duration: 4, delay: 1.5, repeat: Infinity, ease: "easeInOut" }}
                      />
                    </svg>
                  </motion.div>
                </motion.div>

                {CITY_ORBIT.map((node, idx) => {
                  const isActive = activeCity === node.key;
                  const count = startups.filter((s) => s.city === node.key).length;
                  return (
                    <motion.button
                      key={node.key}
                      type="button"
                      onClick={() => setActiveCity(node.key)}
                      onMouseEnter={() => setActiveCity(node.key)}
                      initial={false}
                      animate={
                        reduced
                          ? undefined
                          : {
                              y: isActive ? -3 : [0, idx % 2 === 0 ? -5 : 5, 0],
                              scale: isActive ? 1.06 : 1,
                            }
                      }
                      transition={
                        isActive
                          ? { type: "spring", stiffness: 320, damping: 22 }
                          : { duration: 5 + idx, repeat: Infinity, ease: "easeInOut" }
                      }
                      style={{
                        left: `${node.x}%`,
                        top: `${node.y}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                      className={`absolute flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? "z-20 border-on-surface bg-on-surface text-cream shadow-md"
                          : "z-10 border-outline bg-cream text-on-surface hover:border-on-surface/60"
                      }`}
                    >
                      <MapPin
                        className={`size-3 ${isActive ? "text-vibrant-coral" : "text-on-surface-subtle"}`}
                        aria-hidden="true"
                      />
                      <span>{label(CITIES, node.key, lang)}</span>
                      <span className={`tabular-nums ${isActive ? "text-coral-border" : "text-on-surface-subtle"}`}>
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
                      <p className="text-label-lg font-semibold text-on-surface">{citySummary.cityName}</p>
                      <p className="mt-0.5 truncate text-label-md text-on-surface-muted">
                        {citySummary.startups.length > 0
                          ? citySummary.startups
                              .slice(0, 2)
                              .map((s) => (lang === "ar" && s.name_ar ? s.name_ar : s.name_en))
                              .join(" · ")
                          : label(CITIES, activeCity, lang)}
                        {citySummary.eventCount > 0 && ` · ${citySummary.eventCount} ${t.nav.events}`}
                      </p>
                    </div>
                    <Link
                      href={`/${lang}/startups?city=${activeCity}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-panel px-3.5 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:bg-on-surface hover:text-cream whitespace-nowrap"
                    >
                      {t.home.seeAll}
                      <Arrow className="size-3.5" aria-hidden="true" />
                    </Link>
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
