import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, CheckCircle2, FileText, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { COUNTS, formatDate, formatNumber, getDictionary, isLocale, pick, plural, statusLabel, raiseLine } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { requestDeckAccessAction } from "@/lib/actions";
import { READINESS_ITEM_IDS } from "@/lib/programs";
import { CITIES, SECTORS, STAGES, label, RAISE_INSTRUMENTS, RAISE_ROUNDS } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";
import { Select } from "@/components/form-bits";
import { BookmarkButton } from "@/components/bookmark-button";
import { canViewDeck, type Startup } from "@/lib/data";

export const metadata: Metadata = { robots: { index: false } };

export default async function InvestorPortalPage({ params, searchParams }: PageProps<"/[lang]/account/investor">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireRole(lang, "investor", "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const pickKey = (v: string | undefined, map: Record<string, unknown>) => (v && v in map ? v : undefined);
  const sector = pickKey(first(sp.sector), SECTORS);
  const stage = pickKey(first(sp.stage), STAGES);
  const city = pickKey(first(sp.city), CITIES);
  const watchOnly = first(sp.watch) === "1";
  // The watchlist is the investor's own startup bookmarks (kept on the server, private to them).
  const watchRows = db()
    .prepare(
      `SELECT s.* FROM user_bookmarks b JOIN startups s ON s.id = b.target_id
       WHERE b.user_id = ? AND b.target_type = 'startup' ORDER BY b.created_at DESC`,
    )
    .all(user.id) as Startup[];
  const watchIds = new Set(watchRows.map((s) => s.id));
  const wl = { save: t.bookmarks.watchlistAdd, saved: t.bookmarks.watchlistSaved };
  const query = new URLSearchParams(Object.entries({ sector, stage, city, watch: watchOnly ? "1" : undefined }).filter(([, v]) => v) as [string, string][]).toString();
  const here = `/${lang}/account/investor${query ? `?${query}` : ""}`;

  const where = ["fundraising_status IS NOT NULL", "verification IN ('verified', 'self_reported', 'pending')"];
  const args: string[] = [];
  if (sector) { where.push("sector = ?"); args.push(sector); }
  if (stage) { where.push("stage = ?"); args.push(stage); }
  if (city) { where.push("city = ?"); args.push(city); }

  const deals = (db().prepare(
    `SELECT * FROM startups WHERE ${where.join(" AND ")} ORDER BY verification = 'verified' DESC, featured DESC, created_at DESC`
  ).all(...args) as Startup[]).filter((s) => !watchOnly || watchIds.has(s.id));

  const reqRows = db().prepare("SELECT startup_id, status FROM deck_access_requests WHERE user_id = ?").all(user.id) as { startup_id: number; status: string }[];
  const reqMap = new Map(reqRows.map((r) => [r.startup_id, r.status]));
  const error = formMessage(first(sp.error), lang);

  return (
    <div className="container-page py-xl">
      <PageHeader title={t.investors.portalTitle} intro={t.investors.portalIntro}>
        <Link href={`/${lang}/investors`} className="btn-ghost">{t.investors.title}</Link>
      </PageHeader>

      <div className="mb-lg flex items-start gap-sm rounded-xl border border-outline bg-panel p-base text-body-md text-on-surface-muted">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden />
        <p>{t.investors.firewall}</p>
      </div>

      {first(sp.deckreq) === "sent" && <div className="mb-base"><Notice kind="success">{t.deckShare.requestPending}</Notice></div>}
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}

      <section aria-labelledby="watchlist-title" className="card mb-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-sm">
          <h2 id="watchlist-title" className="section-title">{t.bookmarks.watchlistTitle} <span className="tabular-nums text-on-surface-subtle">({formatNumber(watchRows.length, lang)})</span></h2>
          <p className="text-label-md text-on-surface-subtle">{t.bookmarks.watchlistNote}</p>
        </div>
        {watchRows.length ? (
          <ul className="mt-base grid gap-sm md:grid-cols-2">
            {watchRows.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-sm rounded-md border border-outline p-md">
                <div className="flex min-w-0 items-center gap-sm">
                  <StartupLogo s={s} />
                  <div className="min-w-0">
                    <Link href={`/${lang}/startups/${s.slug}`} className="font-headline text-title-md hover:underline">{pick(s, "name", lang)}</Link>
                    <p className="text-label-md text-on-surface-subtle">
                      {label(SECTORS, s.sector, lang)} · {label(CITIES, s.city, lang)} ·{" "}
                      {s.fundraising_status
                        ? <span className="text-coral-text">{raiseLine(s, lang, RAISE_ROUNDS, RAISE_INSTRUMENTS) || statusLabel(s.fundraising_status, lang)}</span>
                        : t.bookmarks.notRaising}
                    </p>
                  </div>
                </div>
                <BookmarkButton compact lang={lang} targetType="startup" targetId={s.id} bookmarked backTo={here} signedIn labels={{ save: wl.save, saved: t.common.remove }} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-sm text-body-md text-on-surface-muted">{t.bookmarks.watchlistEmpty}</p>
        )}
      </section>

      <form className="card mb-lg grid gap-base sm:grid-cols-4 sm:items-end">
        <Select label={t.common.sector} name="sector" options={SECTORS} lang={lang} defaultValue={sector} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.stage} name="stage" options={STAGES} lang={lang} defaultValue={stage} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={city} includeEmpty emptyLabel={t.common.all} />
        <button className="btn-primary">{t.common.showResults}</button>
        <label className="flex items-center gap-sm text-body-md sm:col-span-4">
          <input type="checkbox" name="watch" value="1" defaultChecked={watchOnly} className="size-5 accent-deep-teal" /> {t.bookmarks.watchlistOnly}
        </label>
      </form>

      <p className="mb-base font-headline text-label-lg text-on-surface-subtle tabular-nums">
        {plural(deals.length, lang, COUNTS[lang].deals)}
      </p>

      {deals.length ? (
        <div className="grid gap-base md:grid-cols-2">
          {deals.map((s) => {
            const readyCount = (db().prepare("SELECT COUNT(*) AS n FROM startup_readiness WHERE startup_id = ?").get(s.id) as { n: number }).n;
            const totalReady = READINESS_ITEM_IDS.length;
            const reqStatus = reqMap.get(s.id);
            return (
              <article key={s.id} className="card flex flex-col justify-between gap-base">
                <div>
                  <div className="flex items-start justify-between gap-sm">
                    <div className="flex items-center gap-md">
                      <StartupLogo s={s} />
                      <div>
                        <Link href={`/${lang}/startups/${s.slug}`} className="font-headline text-title-md hover:underline">
                          {pick(s, "name", lang)}
                        </Link>
                        <p className="text-label-md text-on-surface-subtle">
                          {label(SECTORS, s.sector, lang)} · {label(STAGES, s.stage, lang)} · {label(CITIES, s.city, lang)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-xs">
                      <VerificationBadge status={s.verification} lang={lang} />
                      <BookmarkButton compact lang={lang} targetType="startup" targetId={s.id} bookmarked={watchIds.has(s.id)} backTo={here} signedIn labels={wl} />
                    </div>
                  </div>
                  <p className="mt-sm text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
                  <div className="mt-md flex flex-wrap items-center gap-sm">
                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-3 py-1 text-label-md font-medium tabular-nums">
                      <CheckCircle2 className="size-3.5 text-success" aria-hidden /> {t.investors.readiness}: {readyCount}/{totalReady}
                    </span>
                    {s.fundraising_status && (
                      <span className="chip">{statusLabel(s.fundraising_status, lang)}{raiseLine(s, lang, RAISE_ROUNDS, RAISE_INSTRUMENTS) ? ` · ${raiseLine(s, lang, RAISE_ROUNDS, RAISE_INSTRUMENTS)}` : ""}</span>
                    )}
                    {s.fundraising_status && s.raise_close && <span className="chip">{t.startupForm.raiseClose}: {formatDate(s.raise_close, lang)}</span>}
                  </div>
                  <div>
                    {s.fundraising_status && s.raise_traction && <p className="mt-sm text-label-md text-on-surface-muted">{s.raise_traction}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-sm border-t border-outline pt-base">
                  <Link href={`/${lang}/startups/${s.slug}#request-intro`} className="btn-primary min-h-9">
                    {t.investors.viewStartup} <ArrowUpRight className="size-4" aria-hidden />
                  </Link>
                  {/* Verified investors can open every deck directly (same rule as the profile page and download link). */}
                  {s.deck_file && (
                    canViewDeck(user, s) ? (
                      <a href={`/api/v1/startups/${s.id}/deck`} target="_blank" rel="noopener noreferrer" className="btn-teal min-h-9">
                        <FileText className="size-4" aria-hidden /> {t.deck.view}
                      </a>
                    ) : reqStatus === "pending" ? (
                      <span className="chip">{t.deckShare.requestPending}</span>
                    ) : (
                      <form action={requestDeckAccessAction}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="startup_id" value={s.id} />
                        <input type="hidden" name="back" value={`/${lang}/account/investor`} />
                        <button className="btn-ghost min-h-9">{t.investors.requestDeck}</button>
                      </form>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState>{t.common.noResults}</EmptyState>
      )}
    </div>
  );
}
