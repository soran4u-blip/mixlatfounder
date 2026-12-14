import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Search, X } from "lucide-react";
import { COUNTS, formatNumber, getDictionary, isLocale, plural } from "@/lib/i18n";
import { listStartups, logSearch, STARTUP_SORTS, type StartupSort } from "@/lib/data";
import { CITIES, SECTORS, STAGES, TEAM_SIZES, label } from "@/lib/taxonomy";
import { first } from "@/lib/form-messages";
import { EmptyState, PageHeader, StartupCard } from "@/components/ui";
import { Select } from "@/components/form-bits";
import { FilterPanel } from "@/components/filter-panel";
import { AutoSubmitSelect } from "@/components/auto-submit-select";

export async function generateMetadata({ params }: PageProps<"/[lang]/startups">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).startups.title } : {};
}

export default async function StartupsPage({ params, searchParams }: PageProps<"/[lang]/startups">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const f = {
    q: first(sp.q) ?? "",
    sector: first(sp.sector) && first(sp.sector)! in SECTORS ? first(sp.sector) : undefined,
    city: first(sp.city) && first(sp.city)! in CITIES ? first(sp.city) : undefined,
    stage: first(sp.stage) && first(sp.stage)! in STAGES ? first(sp.stage) : undefined,
    team: first(sp.team) && first(sp.team)! in TEAM_SIZES ? first(sp.team) : undefined,
    verified: first(sp.verified) === "1",
    sort: (STARTUP_SORTS as readonly string[]).includes(first(sp.sort) ?? "") ? (first(sp.sort) as StartupSort) : "recommended",
    lang,
  };
  const rows = listStartups(f);
  if (f.q) logSearch("startups", f.q, rows.length, lang);

  // Applied-filter chips: each removes one filter; shown above results (Baymard applied-filters research).
  const current: Record<string, string> = {};
  if (f.q) current.q = f.q;
  if (f.sector) current.sector = f.sector;
  if (f.city) current.city = f.city;
  if (f.stage) current.stage = f.stage;
  if (f.team) current.team = f.team;
  if (f.verified) current.verified = "1";
  const textOf: Record<string, (v: string) => string> = {
    q: (v) => `“${v}”`, sector: (v) => label(SECTORS, v, lang), city: (v) => label(CITIES, v, lang),
    stage: (v) => label(STAGES, v, lang), team: (v) => label(TEAM_SIZES, v, lang), verified: () => t.startups.verifiedOnly,
  };
  // Removing a filter keeps the chosen sort order.
  const keepSort: [string, string][] = f.sort !== "recommended" ? [["sort", f.sort]] : [];
  const applied = Object.entries(current).map(([key, v]) => {
    const rest = new URLSearchParams([...Object.entries(current).filter(([k]) => k !== key), ...keepSort]);
    const qs = rest.toString();
    return { key, text: textOf[key](v), href: `/${lang}/startups${qs ? `?${qs}` : ""}` };
  });

  return (
    <div className="container-page">
      <PageHeader title={t.startups.title} intro={t.startups.intro}>
        <Link href={`/${lang}/account/startups/new`} className="btn-ghost self-start md:self-auto">{t.home.founderCta}</Link>
      </PageHeader>
      <div className="grid gap-lg lg:grid-cols-[280px_1fr]">
        <aside>
          <form id="startup-filters" className="flex flex-col gap-base" aria-label={t.common.filters}>
            <div>
              <label htmlFor="startup-q" className="label">{t.startups.searchLabel}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-md top-1/2 size-4 -translate-y-1/2 text-on-surface-subtle" aria-hidden />
                <input id="startup-q" name="q" type="search" defaultValue={f.q} placeholder={t.startups.searchHint} className="field h-11 ps-2xl" />
              </div>
            </div>
            <FilterPanel title={t.common.filters} activeCount={applied.length}>
              <div className="flex flex-col gap-base">
                <Select label={t.common.sector} name="sector" options={SECTORS} lang={lang} defaultValue={f.sector} includeEmpty emptyLabel={t.common.all} />
                <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={f.city} includeEmpty emptyLabel={t.common.all} />
                <Select label={t.common.stage} name="stage" options={STAGES} lang={lang} defaultValue={f.stage} includeEmpty emptyLabel={t.common.all} />
                <Select label={t.common.teamSize} name="team" options={TEAM_SIZES} lang={lang} defaultValue={f.team} includeEmpty emptyLabel={t.common.all} />
                <label className="flex min-h-6 items-center gap-sm font-headline text-label-lg text-on-surface">
                  <input type="checkbox" name="verified" value="1" defaultChecked={f.verified} className="size-5 accent-deep-teal" />
                  {t.startups.verifiedOnly}
                </label>
              </div>
            </FilterPanel>
            <button className="btn-primary h-11">{t.common.showResults}</button>
            {applied.length > 0 && (
              <Link href={`/${lang}/startups`} className="text-center font-headline text-label-lg text-deep-teal underline">
                {t.startups.resetFilters}
              </Link>
            )}
          </form>
        </aside>
        <section aria-live="polite">
          <h2 className="sr-only">{lang === "ar" ? "النتائج" : "Results"}</h2>
          <div className="mb-base flex flex-wrap items-center gap-sm">
            <p className="font-headline text-label-lg text-on-surface-subtle">
              {plural(rows.length, lang, COUNTS[lang].startups)}
            </p>
            {applied.map((a) => (
              <Link key={a.key} href={a.href} className="chip min-h-8 hover:border-deep-teal hover:text-deep-teal" aria-label={`${t.common.remove}: ${a.text}`}>
                {a.text} <X className="size-3.5" aria-hidden />
              </Link>
            ))}
            {applied.length > 1 && (
              <Link href={`/${lang}/startups`} className="font-headline text-label-lg text-deep-teal underline">{t.common.clearAll}</Link>
            )}
            <div className="ms-auto flex items-center gap-sm">
              <label htmlFor="startup-sort" className="font-headline text-label-lg text-on-surface-subtle">{t.startups.sortBy}</label>
              <AutoSubmitSelect
                id="startup-sort"
                name="sort"
                form="startup-filters"
                defaultValue={f.sort}
                className="field h-10 w-auto py-0"
                options={[
                  { value: "recommended", label: t.startups.sortRecommended },
                  { value: "recent", label: t.startups.sortRecent },
                  { value: "name", label: t.startups.sortName },
                ]}
              />
            </div>
          </div>
          {rows.length ? (
            <div className="grid gap-base md:grid-cols-2 xl:grid-cols-3">
              {rows.map((s) => <StartupCard key={s.id} s={s} lang={lang} />)}
            </div>
          ) : (
            <EmptyState action={applied.length > 0 && <Link href={`/${lang}/startups`} className="btn-teal">{t.common.clearAll}</Link>}>
              {t.common.noResults}
            </EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}
