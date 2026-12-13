import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { decideFounderAction, decideInvestorAction, toggleFeatureAction, verifyStartupAction } from "@/lib/actions";
import type { Startup } from "@/lib/data";
import { CITIES, INVESTOR_KINDS, SECTORS, label } from "@/lib/taxonomy";
import { first } from "@/lib/form-messages";
import { EmptyState, Notice, StartupLogo, VerificationBadge } from "@/components/ui";

export default async function VerificationQueue({ params, searchParams }: PageProps<"/[lang]/admin/verification">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const me = await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const pending = db().prepare("SELECT * FROM startups WHERE verification = 'pending' ORDER BY created_at").all() as Startup[];
  const founders = hasRole(me, "admin")
    ? (db().prepare("SELECT id, name, email, headline, founder_evidence FROM users WHERE founder_verification = 'pending' ORDER BY id").all() as { id: number; name: string; email: string; headline: string | null; founder_evidence: string }[])
    : [];
  const investorsPending = hasRole(me, "admin")
    ? (db().prepare(
        `SELECT ip.user_id, ip.org_name, ip.investor_kind, ip.thesis_en, ip.website, ip.evidence, u.name, u.email
         FROM investor_profiles ip JOIN users u ON u.id = ip.user_id
         WHERE ip.status = 'pending' ORDER BY ip.created_at ASC`
      ).all() as { user_id: number; org_name: string; investor_kind: string; thesis_en: string; website: string | null; evidence: string | null; name: string; email: string }[])
    : [];
  const others = db()
    .prepare("SELECT * FROM startups WHERE verification != 'pending' ORDER BY verification = 'verified' DESC, featured DESC, name_en")
    .all() as Startup[];

  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.verification}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {hasRole(me, "admin") && (
        <section className="flex flex-col gap-base">
          <h2 className="font-headline text-headline-md">{t.fver.queue}</h2>
          {founders.length === 0 ? <EmptyState>{t.fver.noneQueue}</EmptyState> : (
            <ul className="flex flex-col gap-base">
              {founders.map((f) => (
                <li key={f.id} className="card flex flex-col gap-sm">
                  <p className="font-headline text-title-md"><Link href={`/${lang}/people/${f.id}`} className="hover:underline">{f.name}</Link> <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{f.email}&gt;</span></p>
                  {f.headline && <p className="text-body-md text-on-surface-subtle">{f.headline}</p>}
                  <p className="whitespace-pre-line rounded-md bg-surface-subtle p-sm text-body-md">{f.founder_evidence}</p>
                  <form action={decideFounderAction} className="flex flex-col gap-sm sm:flex-row sm:items-end">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="user_id" value={f.id} />
                    <div className="flex-1">
                      <label htmlFor={`fn-${f.id}`} className="label">{t.fver.note}</label>
                      <input id={`fn-${f.id}`} name="note" className="field" maxLength={500} />
                    </div>
                    <button name="decision" value="verify" className="btn-primary">{t.fver.approve}</button>
                    <button name="decision" value="reject" className="btn border border-error text-error">{t.fver.reject}</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          
          <h2 className="mt-lg font-headline text-headline-md">{t.investors.queue}</h2>
          {investorsPending.length === 0 ? <EmptyState>{t.investors.noneQueue}</EmptyState> : (
            <ul className="flex flex-col gap-base">
              {investorsPending.map((inv) => (
                <li key={inv.user_id} className="card flex flex-col gap-sm">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <p className="font-headline text-title-md">
                      {inv.org_name} · <Link href={`/${lang}/people/${inv.user_id}`} className="hover:underline">{inv.name}</Link>{" "}
                      <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{inv.email}&gt;</span>
                    </p>
                    <span className="chip">{label(INVESTOR_KINDS, inv.investor_kind, lang)}</span>
                  </div>
                  <p className="text-body-md text-on-surface-muted">{inv.thesis_en}</p>
                  {inv.evidence && <p className="whitespace-pre-line rounded-md bg-surface-subtle p-sm text-body-md">{inv.evidence}</p>}
                  {inv.website && <a href={inv.website} target="_blank" rel="noopener noreferrer" className="text-label-md underline" dir="ltr">{inv.website}</a>}
                  <form action={decideInvestorAction} className="flex flex-col gap-sm sm:flex-row sm:items-end">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="user_id" value={inv.user_id} />
                    <div className="flex-1">
                      <label htmlFor={`in-${inv.user_id}`} className="label">{t.investors.note}</label>
                      <input id={`in-${inv.user_id}`} name="note" className="field" maxLength={500} />
                    </div>
                    <button name="decision" value="verify" className="btn-primary">{t.investors.approve}</button>
                    <button name="decision" value="reject" className="btn border border-error text-error">{t.investors.reject}</button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-lg font-headline text-headline-md">{t.fver.startups}</h2>
        </section>
      )}
      <p className="text-body-md text-on-surface-muted">{t.startupForm.verificationNote}</p>
      {pending.length ? (
        <ul className="flex flex-col gap-base">
          {pending.map((s) => (
            <li key={s.id} className="card flex flex-col gap-base">
              <div className="flex flex-wrap items-start justify-between gap-base">
                <div className="flex items-center gap-md">
                  <StartupLogo s={s} />
                  <div>
                    <Link href={`/${lang}/startups/${s.slug}`} className="font-headline text-title-lg hover:underline">{pick(s, "name", lang)}</Link>
                    <p className="text-body-md text-on-surface-subtle">
                      {label(SECTORS, s.sector, lang)} · {label(CITIES, s.city, lang)} · {formatDate(s.created_at, lang)}
                    </p>
                  </div>
                </div>
                <VerificationBadge status={s.verification} lang={lang} />
              </div>
              <dl className="grid gap-sm rounded-md bg-surface-subtle p-md text-body-md sm:grid-cols-3">
                <div><dt className="text-label-md text-on-surface-subtle">{t.startupForm.registration}</dt><dd>{s.registration_no ?? "—"}</dd></div>
                <div><dt className="text-label-md text-on-surface-subtle">{t.startupForm.affiliation}</dt><dd>{s.affiliation ?? "—"}</dd></div>
                <div><dt className="text-label-md text-on-surface-subtle">{t.common.website}</dt><dd className="truncate" dir="ltr">{s.website ?? "—"}</dd></div>
              </dl>
              <form action={verifyStartupAction} className="flex flex-col gap-sm sm:flex-row">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="id" value={s.id} />
                <input name="note" placeholder={t.admin.note} className="field flex-1" />
                <button name="decision" value="approve" className="btn-teal">{t.common.approve}</button>
                <button name="decision" value="reject" className="btn border border-error text-error hover:bg-error-tint">{t.common.reject}</button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>{t.admin.queueEmpty}</EmptyState>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-start text-body-md">
          <thead className="bg-surface-subtle text-label-md text-on-surface-subtle">
            <tr><th className="p-md text-start">Startup</th><th className="p-md text-start">{t.common.status}</th><th className="p-md text-start">{t.common.actions}</th></tr>
          </thead>
          <tbody>
            {others.map((s) => (
              <tr key={s.id} className="border-t border-outline">
                <td className="p-md"><Link href={`/${lang}/startups/${s.slug}`} className="hover:underline">{pick(s, "name", lang)}</Link>{s.featured ? " ★" : ""}</td>
                <td className="p-md"><VerificationBadge status={s.verification} lang={lang} /></td>
                <td className="p-md">
                  {s.verification === "verified" && (
                    <form action={toggleFeatureAction}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={s.id} />
                      <button className="btn-ghost py-xs">{s.featured ? t.admin.unfeature : t.admin.feature}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
