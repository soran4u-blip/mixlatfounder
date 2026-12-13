import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, CheckCircle2, FileText, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { COUNTS, formatDate, getDictionary, isLocale, pick, plural, statusLabel, raiseLine } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { requestDeckAccessAction } from "@/lib/actions";
import { READINESS_ITEM_IDS } from "@/lib/programs";
import { CITIES, SECTORS, STAGES, label, RAISE_INSTRUMENTS, RAISE_ROUNDS } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";
import { Select } from "@/components/form-bits";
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

  const where = ["fundraising_status IS NOT NULL", "verification IN ('verified', 'self_reported', 'pending')"];
  const args: string[] = [];
  if (sector) { where.push("sector = ?"); args.push(sector); }
  if (stage) { where.push("stage = ?"); args.push(stage); }
  if (city) { where.push("city = ?"); args.push(city); }

  const deals = db().prepare(
    `SELECT * FROM startups WHERE ${where.join(" AND ")} ORDER BY verification = 'verified' DESC, featured DESC, created_at DESC`
  ).all(...args) as Startup[];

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

      <form className="card mb-lg grid gap-base sm:grid-cols-4 sm:items-end">
        <Select label={t.common.sector} name="sector" options={SECTORS} lang={lang} defaultValue={sector} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.stage} name="stage" options={STAGES} lang={lang} defaultValue={stage} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={city} includeEmpty emptyLabel={t.common.all} />
        <button className="btn-primary">{t.common.showResults}</button>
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
                    <VerificationBadge status={s.verification} lang={lang} />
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
