import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { X } from "lucide-react";
import { COUNTS, formatNumber, getDictionary, isLocale, plural } from "@/lib/i18n";
import { CLOSES_WITHIN, listOpportunities, opportunityCounts, logSearch, userBookmarkSet } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";
import { BookmarkButton } from "@/components/bookmark-button";
import { CITIES, OPPORTUNITY_CATEGORIES, STAGES, label } from "@/lib/taxonomy";
import { first } from "@/lib/form-messages";
import { EmptyState, OpportunityCard, PageHeader } from "@/components/ui";
import { Select } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/opportunities">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).opportunities.title } : {};
}

export default async function OpportunitiesPage({ params, searchParams }: PageProps<"/[lang]/opportunities">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const pickKey = (v: string | undefined, map: Record<string, unknown>) => (v && v in map ? v : undefined);
  const f = {
    category: pickKey(first(sp.category), OPPORTUNITY_CATEGORIES),
    city: pickKey(first(sp.city), CITIES),
    stage: pickKey(first(sp.stage), STAGES),
    q: first(sp.q) ?? "",
    closes: CLOSES_WITHIN.find((d) => d === first(sp.closes)),
  };
  const closesLabel = (d: string) => t.opportunities.closesWithin[d];
  const user = await getCurrentUser();
  const savedOppIds = user ? userBookmarkSet(user.id, "opportunity") : new Set<number>();
  const rows = listOpportunities(f);
  if (f.q) logSearch("opportunities", f.q, rows.length, lang);
  const counts = opportunityCounts();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabHref = (cat?: string) => {
    const qs = new URLSearchParams();
    if (cat) qs.set("category", cat);
    if (f.city) qs.set("city", f.city);
    if (f.stage) qs.set("stage", f.stage);
    if (f.closes) qs.set("closes", f.closes);
    if (f.q) qs.set("q", f.q);
    const s = qs.toString();
    return `/${lang}/opportunities${s ? `?${s}` : ""}`;
  };

  // Applied-filter chips: one per active filter, each removes only itself (Baymard applied-filters research).
  const current: Record<string, string> = {};
  if (f.category) current.category = f.category;
  if (f.q) current.q = f.q;
  if (f.city) current.city = f.city;
  if (f.stage) current.stage = f.stage;
  if (f.closes) current.closes = f.closes;
  const textOf: Record<string, (v: string) => string> = {
    category: (v) => label(OPPORTUNITY_CATEGORIES, v, lang), q: (v) => `“${v}”`,
    city: (v) => label(CITIES, v, lang), stage: (v) => `${t.opportunities.eligibility}: ${label(STAGES, v, lang)}`,
    closes: (v) => closesLabel(v),
  };
  const applied = Object.entries(current).map(([key, v]) => {
    const qs = new URLSearchParams(Object.entries(current).filter(([k]) => k !== key)).toString();
    return { key, text: textOf[key](v), href: `/${lang}/opportunities${qs ? `?${qs}` : ""}` };
  });
  const clearHref = `/${lang}/opportunities`;

  return (
    <div className="container-page">
      <PageHeader title={t.opportunities.title} intro={t.opportunities.intro}>
        <Link href={`/${lang}/opportunities/submit`} className="btn-primary">{t.opportunities.submit}</Link>
      </PageHeader>

      <nav aria-label={t.opportunities.category} className="-mx-base mb-lg flex gap-sm overflow-x-auto px-base pb-xs [scrollbar-width:thin]">
        {[[undefined, t.common.all, total] as const, ...Object.entries(OPPORTUNITY_CATEGORIES).map(([k, v]) => [k, v[lang], counts[k] ?? 0] as const)].map(
          ([k, text, n]) => {
            const active = f.category === k;
            return (
              <Link
                key={k ?? "all"}
                href={tabHref(k)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-sm rounded-full px-base py-sm font-headline text-label-lg transition-colors ${
                  active ? "bg-deep-teal text-white" : "border border-outline bg-surface text-on-surface-muted hover:border-outline-strong hover:text-on-surface"
                }`}
              >
                {text}
                <span className={`rounded-full px-sm text-label-md tabular-nums ${active ? "bg-teal-mid" : "bg-surface-subtle"}`}>
                  {formatNumber(n, lang)}
                </span>
              </Link>
            );
          },
        )}
      </nav>

      <form className="card mb-lg grid gap-base sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_180px_180px_180px_auto]">
        {f.category && <input type="hidden" name="category" value={f.category} />}
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="q" className="label">{t.home.search}</label>
          <input id="q" name="q" defaultValue={f.q} className="field" />
        </div>
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={f.city} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.opportunities.eligibility} name="stage" options={STAGES} lang={lang} defaultValue={f.stage} includeEmpty emptyLabel={t.common.any} />
        <div>
          <label htmlFor="closes" className="label">{t.opportunities.closes}</label>
          <select id="closes" name="closes" defaultValue={f.closes ?? ""} className="field">
            <option value="">{t.common.any}</option>
            {CLOSES_WITHIN.map((d) => <option key={d} value={d}>{closesLabel(d)}</option>)}
          </select>
        </div>
        <button className="btn-primary sm:col-span-2 lg:col-span-1">{t.common.showResults}</button>
      </form>

      <section aria-live="polite">
        <h2 className="sr-only">{lang === "ar" ? "النتائج" : "Results"}</h2>
        <div className="mb-base flex flex-wrap items-center gap-sm">
          <p className="font-headline text-label-lg text-on-surface-subtle">
            {plural(rows.length, lang, COUNTS[lang].opportunities)}
          </p>
          {applied.map((a) => (
            <Link key={a.key} href={a.href} className="chip min-h-8 hover:border-on-surface hover:text-on-surface" aria-label={`${t.common.remove}: ${a.text}`}>
              {a.text} <X className="size-3.5" aria-hidden />
            </Link>
          ))}
          {applied.length > 1 && (
            <Link href={clearHref} className="font-headline text-label-lg text-on-surface underline">{t.common.clearAll}</Link>
          )}
        </div>
        {rows.length ? (
          <div className="grid gap-base md:grid-cols-2">{rows.map((o) => <OpportunityCard key={o.id} o={o} lang={lang} actionSlot={<BookmarkButton compact lang={lang} targetType="opportunity" targetId={o.id} bookmarked={savedOppIds.has(o.id)} backTo={tabHref(f.category)} signedIn={!!user} />} />)}</div>
        ) : (
          <EmptyState action={applied.length > 0 && <Link href={clearHref} className="btn-teal">{t.common.clearAll}</Link>}>
            {t.common.noResults}
          </EmptyState>
        )}
      </section>
    </div>
  );
}
