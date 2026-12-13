import Link from "next/link";
import { notFound } from "next/navigation";
import { staffQueue } from "@/lib/data";
import { db } from "@/lib/db";
import { formatNumber, getDictionary, isLocale } from "@/lib/i18n";
import { CITIES, SECTORS, label } from "@/lib/taxonomy";
import { hasRole, requireRole } from "@/lib/auth";
import { deleteSampleDataAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";

export default async function AdminDashboard({ params, searchParams }: PageProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireRole(lang, "admin", "organizer", "editor");
  const isAdmin = hasRole(user, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang).admin;
  const dict = getDictionary(lang);
  const q = staffQueue(user);
  // Work waiting for this person; site-wide analytics below are for admins only.
  const inbox = [
    { href: "/verification", text: t.verification, n: q.verification },
    { href: "/opportunities", text: t.opportunities, n: q.opportunities },
    { href: "/events", text: t.events, n: q.events },
    { href: "/inquiries", text: t.inquiries, n: q.inquiries },
    { href: "/programs", text: dict.adminPrograms.title, n: q.programs },
  ].filter((i) => i.n > 0);
  const one = (sql: string, ...a: string[]) => (db().prepare(sql).get(...a) as { n: number }).n;
  const nowTs = new Date().toISOString().slice(0, 19);
  const kpis = [
    { label: t.kpiMembers, n: one("SELECT COUNT(*) AS n FROM users"), target: 500 },
    { label: t.kpiVerified, n: one("SELECT COUNT(*) AS n FROM startups WHERE verification = 'verified'"), target: 120 },
    { label: t.kpiPending, n: one("SELECT COUNT(*) AS n FROM startups WHERE verification = 'pending'") },
    { label: t.kpiEvents, n: one("SELECT COUNT(*) AS n FROM events WHERE status = 'published' AND ends_at >= ?", nowTs) },
    { label: t.kpiRegs, n: one("SELECT COUNT(*) AS n FROM event_registrations"), target: 400 },
    { label: t.kpiOpps, n: one("SELECT COUNT(*) AS n FROM opportunities WHERE status = 'published' AND deadline >= date('now')"), target: 60 },
    { label: t.kpiInquiries, n: one("SELECT COUNT(*) AS n FROM partner_inquiries WHERE status IN ('new','in_review')") },
  ];
  const samples =
    one("SELECT COUNT(*) AS n FROM startups WHERE is_sample = 1") +
    one("SELECT COUNT(*) AS n FROM events WHERE is_sample = 1") +
    one("SELECT COUNT(*) AS n FROM mentors WHERE is_sample = 1") +
    one("SELECT COUNT(*) AS n FROM media_items WHERE is_sample = 1") +
    one("SELECT COUNT(*) AS n FROM cohorts WHERE is_sample = 1") +
    one("SELECT COUNT(*) AS n FROM investor_profiles WHERE is_sample = 1");
  const ap = getDictionary(lang).adminPrograms;
  const mentorReqs = one("SELECT COUNT(*) AS n FROM mentorship_requests WHERE status IN ('open', 'scheduled')");
  const cohortApps = one("SELECT COUNT(*) AS n FROM cohort_applications");
  const deckLinks = one("SELECT COUNT(*) AS n FROM deck_links WHERE revoked_at IS NULL");
  const verifiedInvestors = one("SELECT COUNT(*) AS n FROM investor_profiles WHERE status = 'verified'");
  const govRows = db().prepare("SELECT city, COUNT(*) AS n FROM startups GROUP BY city ORDER BY n DESC LIMIT 8").all() as { city: string; n: number }[];
  const sectorRows = db().prepare("SELECT sector, COUNT(*) AS n FROM startups GROUP BY sector ORDER BY n DESC LIMIT 8").all() as { sector: string; n: number }[];
  const error = formMessage(first(sp.error), lang);
  const a = getDictionary(lang).analytics;
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const signups = one("SELECT COUNT(*) AS n FROM users WHERE created_at >= ?", since);
  const members = one("SELECT COUNT(*) AS n FROM users");
  const complete = one("SELECT COUNT(*) AS n FROM users WHERE COALESCE(headline, '') <> '' AND COALESCE(city, '') <> '' AND COALESCE(bio, '') <> ''");
  const funnel = db()
    .prepare(`SELECT COUNT(*) AS regs, COUNT(r.checked_in_at) AS ins FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE e.ends_at < ?`)
    .get(nowTs) as { regs: number; ins: number };
  const searches = one("SELECT COUNT(*) AS n FROM search_log WHERE created_at >= ?", since);
  const topQ = (zero: boolean) =>
    db()
      .prepare(`SELECT area, q, COUNT(*) AS n FROM search_log WHERE created_at >= ? ${zero ? "AND results = 0" : ""} GROUP BY area, q ORDER BY n DESC LIMIT 8`)
      .all(since) as { area: string; q: string; n: number }[];
  const top = topQ(false);
  const zero = topQ(true);
  const pct = (x: number, y: number) => (y ? new Intl.NumberFormat(lang === "ar" ? "ar-IQ" : "en-US", { style: "percent" }).format(x / y) : "—");

  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.dashboard}</h1>
      {error && <Notice kind="error">{error}</Notice>}
      {samples > 0 && isAdmin && <Notice kind="warning">{t.seedWarning}</Notice>}
      <section aria-labelledby="inbox-title" className="card">
        <h2 id="inbox-title" className="font-headline text-title-lg">{t.inboxTitle}</h2>
        {inbox.length ? (
          <ul className="mt-sm grid gap-sm sm:grid-cols-2">
            {inbox.map((i) => (
              <li key={i.href}>
                <Link href={`/${lang}/admin${i.href}`} className="flex items-center justify-between gap-sm rounded-md border border-outline p-md hover:border-deep-teal">
                  <span className="font-headline text-label-lg">{i.text}</span>
                  <span className="rounded-full bg-vibrant-coral px-2 py-0.5 font-headline text-label-md text-white tabular-nums">{formatNumber(i.n, lang)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-xs text-body-md text-on-surface-subtle">{t.inboxEmpty}</p>
        )}
      </section>
      {isAdmin && (<>
      <div className="grid grid-cols-2 gap-base xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="card">
            <p className="text-body-md text-on-surface-subtle">{k.label}</p>
            <p className="mt-xs font-headline text-headline-lg text-deep-teal tabular-nums">{formatNumber(k.n, lang)}</p>
            {k.target && (
              <div className="mt-sm">
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                  <div className="h-full rounded-full bg-vibrant-coral" style={{ width: `${Math.min(100, (k.n / k.target) * 100)}%` }} />
                </div>
                <p className="mt-xs text-label-md text-on-surface-subtle tabular-nums">/ {formatNumber(k.target, lang)}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <section className="flex flex-col gap-base">
        <h2 className="font-headline text-headline-md">{a.title}</h2>
        <div className="grid grid-cols-2 gap-base xl:grid-cols-4">
          {[
            { label: a.signups, v: formatNumber(signups, lang) },
            { label: a.completion, v: pct(complete, members) },
            { label: a.conversion, v: pct(funnel.ins, funnel.regs), note: a.conversionNote },
            { label: a.searches, v: formatNumber(searches, lang) },
          ].map((k) => (
            <div key={k.label} className="card">
              <p className="text-body-md text-on-surface-subtle">{k.label}</p>
              <p className="mt-xs font-headline text-headline-lg tabular-nums">{k.v}</p>
              {k.note && <p className="mt-xs text-label-md text-on-surface-subtle">{k.note}</p>}
            </div>
          ))}
        </div>
        <div className="grid gap-base md:grid-cols-2">
          {[{ title: a.topSearches, rows: top }, { title: a.zeroSearches, rows: zero }].map((b) => (
            <div key={b.title} className="card">
              <h3 className="font-headline text-title-md">{b.title}</h3>
              {b.rows.length ? (
                <ol className="mt-sm flex flex-col gap-xs">
                  {b.rows.map((r) => (
                    <li key={r.area + r.q} className="flex items-center gap-sm text-body-md">
                      <span className="flex-1 truncate">“{r.q}”</span>
                      <span className="chip">{r.area === "startups" ? getDictionary(lang).nav.startups : getDictionary(lang).nav.opportunities}</span>
                      <span className="tabular-nums text-on-surface-subtle">{formatNumber(r.n, lang)}{a.times}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-sm text-body-md text-on-surface-subtle">{a.none}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-base">
        <h2 className="font-headline text-headline-md">{ap.ecosystemMetrics}</h2>
        <div className="grid grid-cols-2 gap-base xl:grid-cols-4">
          {[
            { label: getDictionary(lang).admin.mentorship, n: mentorReqs },
            { label: ap.cohorts, n: cohortApps },
            { label: getDictionary(lang).deck.title, n: deckLinks },
            { label: getDictionary(lang).investors.nav, n: verifiedInvestors },
          ].map((m) => (
            <div key={m.label} className="card">
              <p className="text-body-md text-on-surface-subtle">{m.label}</p>
              <p className="mt-xs font-headline text-headline-lg text-deep-teal tabular-nums">{formatNumber(m.n, lang)}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-base md:grid-cols-2">
          <div className="card">
            <h3 className="font-headline text-title-md">{ap.govBreakdown}</h3>
            <ol className="mt-sm flex flex-col gap-xs">
              {govRows.map((r) => (
                <li key={r.city} className="flex items-center justify-between text-body-md">
                  <span>{label(CITIES, r.city, lang)}</span>
                  <span className="font-headline text-label-lg tabular-nums">{formatNumber(r.n, lang)}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card">
            <h3 className="font-headline text-title-md">{ap.sectorBreakdown}</h3>
            <ol className="mt-sm flex flex-col gap-xs">
              {sectorRows.map((r) => (
                <li key={r.sector} className="flex items-center justify-between text-body-md">
                  <span>{label(SECTORS, r.sector, lang)}</span>
                  <span className="font-headline text-label-lg tabular-nums">{formatNumber(r.n, lang)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      </>)}
      {samples > 0 && hasRole(user, "admin") && (
        <form action={deleteSampleDataAction} className="card flex flex-col gap-sm sm:flex-row sm:items-center">
          <input type="hidden" name="lang" value={lang} />
          <p className="flex-1 text-body-md text-on-surface-muted">Type <code dir="ltr">DELETE SAMPLES</code> to confirm.</p>
          <input name="confirm" className="field sm:max-w-[14rem]" dir="ltr" autoComplete="off" aria-label="Confirm" />
          <button className="btn border border-error text-error hover:bg-error-tint">{t.deleteSamples}</button>
        </form>
      )}
    </div>
  );
}
