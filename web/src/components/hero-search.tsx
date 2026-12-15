"use client";

import Link from "next/link";
import { useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import { CITIES, SECTORS, label } from "@/lib/taxonomy";
import { normalizeArabic } from "@/lib/text";

export type HeroStartupItem = {
  id: number; slug: string; name_en: string; name_ar: string | null;
  tagline_en: string; tagline_ar: string | null; city: string; sector: string;
};
export type HeroEventItem = { id: number; slug: string; title_en: string; title_ar: string | null; city: string };
export type HeroOppItem = { id: number; title_en: string; title_ar: string | null; org_name: string };

/**
 * The landing page search: a plain GET form to the startup directory (works without JavaScript),
 * plus instant suggestions across startups, events and opportunities while typing.
 * Renders the same markup on the server and the client, so it never causes a hydration mismatch.
 */
export function HeroSearch({
  lang, startups, events, opportunities,
}: { lang: Locale; startups: HeroStartupItem[]; events: HeroEventItem[]; opportunities: HeroOppItem[] }) {
  const t = getDictionary(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return null;
    // Match either language (Arabic letter variants folded), including city and sector names in both languages.
    const hit = (...values: (string | null | undefined)[]) => values.some((v) => normalizeArabic(v ?? "").includes(q));
    const cityNames = (key: string) => [key, label(CITIES, key, "en"), label(CITIES, key, "ar")];
    const sectorNames = (key: string) => [key, label(SECTORS, key, "en"), label(SECTORS, key, "ar")];
    return {
      startups: startups.filter((s) => hit(s.name_en, s.name_ar, s.tagline_en, s.tagline_ar, ...cityNames(s.city), ...sectorNames(s.sector))).slice(0, 3),
      events: events.filter((e) => hit(e.title_en, e.title_ar, ...cityNames(e.city))).slice(0, 2),
      opps: opportunities.filter((o) => hit(o.title_en, o.title_ar, o.org_name)).slice(0, 2),
    };
  }, [query, startups, events, opportunities]);

  const showList = open && matches !== null;
  const empty = matches && !matches.startups.length && !matches.events.length && !matches.opps.length;
  const name = (en: string, ar: string | null) => (lang === "ar" && ar ? ar : en);
  const row = "flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-start hover:bg-panel focus-visible:bg-panel";

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        // Keep suggestions open while keyboard focus moves from the input into a result link.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <form action={`/${lang}/search`} method="GET" role="search" className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="hero-q" className="sr-only">{t.home.searchPlaceholder}</label>
          <Search className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
          <input
            ref={inputRef}
            id="hero-q" name="q" type="search" autoComplete="off" value={query}
            aria-expanded={showList} aria-controls={listId}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setOpen(false);
                inputRef.current?.focus();
              } else if (e.key === "ArrowDown" && showList) {
                e.preventDefault();
                rootRef.current?.querySelector<HTMLAnchorElement>("[data-search-suggestion]")?.focus();
              }
            }}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            placeholder={t.home.searchPlaceholder}
            className="h-12 w-full rounded-full border border-outline-strong/60 bg-surface ps-12 pe-4 text-body-md text-on-surface placeholder:text-on-surface-subtle focus:border-on-surface focus:outline-none"
          />
        </div>
        <div className="relative shrink-0">
          <label htmlFor="hero-city" className="sr-only">{t.home.cityPicker}</label>
          <MapPin className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
          <select
            id="hero-city" name="city" defaultValue=""
            className="h-12 w-full appearance-none rounded-full border border-outline-strong/60 bg-surface ps-10 pe-9 text-body-md text-on-surface focus:border-on-surface focus:outline-none sm:w-44"
          >
            <option value="">{t.home.allIraq}</option>
            {Object.entries(CITIES).map(([key, v]) => <option key={key} value={key}>{v[lang]}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
        </div>
        <button type="submit" className="btn-primary h-12 px-7">{t.home.search}</button>
      </form>

      {showList && (
        <div id={listId} aria-label={lang === "ar" ? "اقتراحات البحث" : "Search suggestions"} className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-outline bg-surface p-2 shadow-xl">
          {empty ? (
            <p className="px-3 py-2 text-body-md text-on-surface-subtle">{t.common.noResults}</p>
          ) : (
            <ul className="divide-y divide-outline">
              {matches!.startups.map((s) => (
                <li key={`s${s.id}`}>
                  <Link href={`/${lang}/startups/${s.slug}`} data-search-suggestion onMouseDown={(ev) => ev.preventDefault()} className={row}>
                    <span>
                      <span className="block text-label-lg font-semibold">{name(s.name_en, s.name_ar)}</span>
                      <span className="text-label-md text-on-surface-subtle">{label(SECTORS, s.sector, lang)}, {label(CITIES, s.city, lang)}</span>
                    </span>
                    <Arrow className="size-4 shrink-0 text-on-surface-subtle" aria-hidden />
                  </Link>
                </li>
              ))}
              {matches!.events.map((e) => (
                <li key={`e${e.id}`}>
                  <Link href={`/${lang}/events/${e.slug}`} data-search-suggestion onMouseDown={(ev) => ev.preventDefault()} className={row}>
                    <span>
                      <span className="block text-label-lg font-semibold">{name(e.title_en, e.title_ar)}</span>
                      <span className="text-label-md text-coral-text">{t.nav.events}, {label(CITIES, e.city, lang)}</span>
                    </span>
                    <Arrow className="size-4 shrink-0 text-on-surface-subtle" aria-hidden />
                  </Link>
                </li>
              ))}
              {matches!.opps.map((o) => (
                <li key={`o${o.id}`}>
                  <Link href={`/${lang}/opportunities/${o.id}`} onMouseDown={(e) => e.preventDefault()} className={row}>
                    <span>
                      <span className="block text-label-lg font-semibold">{name(o.title_en, o.title_ar)}</span>
                      <span className="text-label-md text-on-surface-subtle">{t.nav.opportunities}, {o.org_name}</span>
                    </span>
                    <Arrow className="size-4 shrink-0 text-on-surface-subtle" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
