import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, Building2, ClipboardList, Download, GraduationCap, PlusCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { CITIES, COHORT_APP_STATUSES, OPPORTUNITY_CATEGORIES, PARTNER_KINDS, STAGES, label } from "@/lib/taxonomy";
import { ApplicationsList, type AppRow } from "@/components/applications-list";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { Field, Select, TextArea } from "@/components/form-bits";
import { cohortApplicationStatusAction, proposeCohortAction, submitPartnerOpportunityAction, updatePartnerProfileAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";

export const metadata: Metadata = { robots: { index: false } };

type PartnerWorkspaceRow = {
  id: number; slug: string; name_en: string; name_ar: string | null; kind: string;
  website: string | null; description_en: string; description_ar: string | null; status: string; logo_consent: number;
  opportunity_count: number; pending_count: number; published_count: number;
};

type PartnerOpportunity = {
  id: number; title_en: string; title_ar: string | null; category: string; city: string; deadline: string; status: string; apply_mode: string; created_at: string; app_count: number; review_note: string | null;
};
type PartnerCohortApp = {
  id: number; cohort_id: number; cohort_title_en: string; cohort_title_ar: string | null; startup_name: string;
  stage: string; city: string; traction: string | null; pitch: string; status: string; note: string | null; created_at: string;
  applicant_name: string; applicant_email: string;
};

export default async function PartnerWorkspacePage({ params, searchParams }: PageProps<"/[lang]/account/partner">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  if (!user.roles.includes("partner")) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  const partners = db().prepare(
    `SELECT p.*,
      (SELECT COUNT(*) FROM partner_opportunities po WHERE po.partner_id = p.id) AS opportunity_count,
      (SELECT COUNT(*) FROM partner_opportunities po JOIN opportunities o ON o.id = po.opportunity_id WHERE po.partner_id = p.id AND o.status = 'pending') AS pending_count,
      (SELECT COUNT(*) FROM partner_opportunities po JOIN opportunities o ON o.id = po.opportunity_id WHERE po.partner_id = p.id AND o.status = 'published') AS published_count
     FROM partners p JOIN partner_members pm ON pm.partner_id = p.id
     WHERE pm.user_id = ? ORDER BY p.name_en`
  ).all(user.id) as PartnerWorkspaceRow[];

  if (!partners.length) notFound();

  return (
    <div className="container-page py-xl">
      <PageHeader title={t.partnerWorkspace.title} intro={t.partnerWorkspace.intro} />
      {first(sp.sent) && <div className="mb-base"><Notice kind="success">{t.partnerWorkspace.submitted}</Notice></div>}
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      {!user.email_verified_at && <div className="mb-base"><Notice kind="warning">{t.partnerWorkspace.verifyEmail}</Notice></div>}
      <div className="mb-lg flex flex-wrap items-center justify-between gap-sm">
        <p className="text-body-md text-on-surface-muted">{t.partnerWorkspace.accessNote}</p>
        <Link href={`/${lang}/account`} className="btn-ghost">{t.partnerWorkspace.account}</Link>
      </div>
      <div className="grid gap-lg">
        {partners.map((p) => {
          const opportunities = db().prepare(
            `SELECT o.id, o.title_en, o.title_ar, o.category, o.city, o.deadline, o.status, o.apply_mode, o.created_at, o.review_note,
                    (SELECT COUNT(*) FROM opportunity_applications oa WHERE oa.opportunity_id = o.id) AS app_count
             FROM partner_opportunities po JOIN opportunities o ON o.id = po.opportunity_id
             WHERE po.partner_id = ? ORDER BY o.created_at DESC LIMIT 20`
          ).all(p.id) as PartnerOpportunity[];
          const partnerApps = db().prepare(
            `SELECT a.id, o.title_en AS opportunity, a.name, a.email, a.phone, a.link, a.message, a.status, a.created_at
             FROM opportunity_applications a
             JOIN opportunities o ON o.id = a.opportunity_id
             JOIN partner_opportunities po ON po.opportunity_id = o.id
             WHERE po.partner_id = ? ORDER BY a.created_at DESC LIMIT 60`
          ).all(p.id) as AppRow[];
          const cohortApps = db().prepare(
            `SELECT ca.id, ca.cohort_id, c.title_en AS cohort_title_en, c.title_ar AS cohort_title_ar,
                    ca.startup_name, ca.stage, ca.city, ca.traction, ca.pitch, ca.status, ca.note, ca.created_at,
                    u.name AS applicant_name, u.email AS applicant_email
             FROM cohort_applications ca
             JOIN cohorts c ON c.id = ca.cohort_id
             JOIN users u ON u.id = ca.user_id
             WHERE c.partner_id = ? ORDER BY ca.created_at DESC LIMIT 60`
          ).all(p.id) as PartnerCohortApp[];
          return (
            <section key={p.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-base">
                <div className="flex items-start gap-sm">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-coral-tint text-coral-text"><Building2 className="size-6" aria-hidden /></span>
                  <div>
                    <h2 className="font-headline text-title-lg">{pick(p, "name", lang)}</h2>
                    <p className="text-label-md text-on-surface-subtle">{label(PARTNER_KINDS, p.kind, lang)}</p>
                  </div>
                </div>
                {p.status === "published" && p.logo_consent ? (
                  <Link href={`/${lang}/partners/${p.slug}`} className="btn-ghost"><ArrowUpRight className="size-4" aria-hidden />{t.partnerWorkspace.publicProfile}</Link>
                ) : (
                  <span className="chip">{t.partnerWorkspace.notListed}</span>
                )}
              </div>
              <div className="mt-lg grid grid-cols-3 gap-sm">
                <div className="rounded-lg bg-panel p-md"><p className="text-label-md text-on-surface-subtle">{t.partnerWorkspace.total}</p><p className="mt-xs font-headline text-title-xl tabular-nums">{p.opportunity_count}</p></div>
                <div className="rounded-lg bg-panel p-md"><p className="text-label-md text-on-surface-subtle">{t.partnerWorkspace.pending}</p><p className="mt-xs font-headline text-title-xl tabular-nums">{p.pending_count}</p></div>
                <div className="rounded-lg bg-panel p-md"><p className="text-label-md text-on-surface-subtle">{t.partnerWorkspace.published}</p><p className="mt-xs font-headline text-title-xl tabular-nums">{p.published_count}</p></div>
              </div>
              <details id={`profile-${p.id}`} className="mt-lg rounded-xl border border-outline p-base scroll-mt-24" open={!!first(sp.profile)}>
                <summary className="cursor-pointer font-headline text-title-md">{t.partnerWorkspace.editProfile}</summary>
                {first(sp.profile) && <div className="mt-sm"><Notice kind="success">{t.account.saved}</Notice></div>}
                <form action={updatePartnerProfileAction} className="mt-base grid gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="partner_id" value={p.id} />
                  <TextArea label={t.partnerWorkspace.descriptionEn} name="description_en" id={`pp-desc-en-${p.id}`} defaultValue={p.description_en} required rows={4} dir="ltr" />
                  <TextArea label={t.partnerWorkspace.descriptionAr} name="description_ar" id={`pp-desc-ar-${p.id}`} defaultValue={p.description_ar ?? ""} rows={4} dir="rtl" />
                  <Field label={t.common.website} name="website" id={`pp-web-${p.id}`} type="url" defaultValue={p.website ?? ""} dir="ltr" placeholder="https://" />
                  <p className="text-label-md text-on-surface-subtle">{t.partnerWorkspace.profileNote}</p>
                  <button className="btn-primary self-start">{t.common.save}</button>
                </form>
              </details>
              <div className="mt-xl grid items-start gap-lg lg:grid-cols-[1.1fr_.9fr]">
                <div>
                  <h3 className="flex items-center gap-sm font-headline text-title-md"><ClipboardList className="size-5" aria-hidden />{t.partnerWorkspace.opportunityHistory}</h3>
                  {opportunities.length ? (
                    <ul className="mt-sm divide-y divide-outline">
                      {opportunities.map((o) => <li key={o.id} className="flex flex-wrap items-center gap-sm py-sm"><div className="min-w-0 flex-1"><Link href={`/${lang}/opportunities/${o.id}`} className="font-headline text-label-lg hover:underline">{pick(o, "title", lang)}</Link><p className="text-label-md text-on-surface-subtle">{label(OPPORTUNITY_CATEGORIES, o.category, lang)} · {label(CITIES, o.city, lang)} · {t.partnerWorkspace.deadline}: {formatDate(o.deadline, lang)}</p>{o.review_note && o.status !== "published" && <p className="text-label-md text-on-surface-muted">{t.opportunities.reason}: {o.review_note}</p>}</div>{o.app_count > 0 && <a href={`/api/v1/partner/opportunities/${o.id}/applicants.csv`} className="btn-ghost min-h-8 px-sm text-label-md"><Download className="size-3.5" aria-hidden /> {t.partnerOps.exportCsv} ({o.app_count})</a>}<span className="chip">{o.status === "published" ? t.partnerWorkspace.published : o.status === "pending" ? t.partnerWorkspace.pending : statusLabel(o.status, lang)}</span></li>)}
                    </ul>
                  ) : <div className="mt-sm"><EmptyState>{t.partnerWorkspace.noOpportunities}</EmptyState></div>}
                </div>
                  {partnerApps.length > 0 && (
                    <div className="mt-xl border-t border-outline pt-lg">
                      <h3 className="mb-sm font-headline text-title-md">{t.partnerOps.appsTitle}</h3>
                      <ApplicationsList rows={partnerApps} lang={lang} backTo={`/${lang}/account/partner`} />
                    </div>
                  )}
                  <div className="mt-xl border-t border-outline pt-lg">
                    <h3 className="mb-sm flex items-center gap-sm font-headline text-title-md"><GraduationCap className="size-5" aria-hidden />{t.partnerOps.cohortsTitle}</h3>
                    {cohortApps.length > 0 ? (
                      <ul className="flex flex-col gap-sm">
                        {cohortApps.map((ca) => (
                          <li key={ca.id} className="rounded-lg border border-outline p-md">
                            <div className="flex flex-wrap items-center justify-between gap-sm">
                              <div>
                                <p className="font-headline text-label-lg">{ca.startup_name} — {(lang === "ar" ? ca.cohort_title_ar : null) ?? ca.cohort_title_en}</p>
                                <p className="text-label-md text-on-surface-subtle">{ca.applicant_name} ({ca.applicant_email}) · {label(STAGES, ca.stage, lang)} · {label(CITIES, ca.city, lang)}</p>
                              </div>
                              <span className="chip">{label(COHORT_APP_STATUSES, ca.status, lang)}</span>
                            </div>
                            {ca.traction && <p className="mt-xs text-label-md text-on-surface-muted">{ca.traction}</p>}
                            <p className="mt-xs text-body-md text-on-surface-muted">{ca.pitch}</p>
                            <form action={cohortApplicationStatusAction} className="mt-sm flex flex-wrap items-center gap-xs">
                              <input type="hidden" name="lang" value={lang} />
                              <input type="hidden" name="id" value={ca.id} />
                              <input type="hidden" name="back" value={`/${lang}/account/partner`} />
                              <select name="status" defaultValue={ca.status} className="field max-w-[12rem] py-xs" aria-label={t.common.status}>
                                {Object.entries(COHORT_APP_STATUSES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                              </select>
                              <input name="note" defaultValue={ca.note ?? ""} placeholder={t.admin.note} className="field min-w-[12rem] flex-1 py-xs" maxLength={500} />
                              <button className="btn-teal min-h-9 py-xs">{t.partnerOps.updateStatus}</button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="text-body-md text-on-surface-subtle">{t.partnerOps.noCohortApps}</p>}
                    <details id={`cohort-${p.id}`} className="mt-base rounded-xl border border-outline p-base scroll-mt-24" open={!!first(sp.cohort)}>
                      <summary className="cursor-pointer font-headline text-label-lg">{t.partnerWorkspace.proposeCohort}</summary>
                      {first(sp.cohort) && <div className="mt-sm"><Notice kind="success">{t.partnerWorkspace.cohortProposed}</Notice></div>}
                      <form action={proposeCohortAction} className="mt-base grid gap-sm sm:grid-cols-2">
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="partner_id" value={p.id} />
                        <Field label={t.partnerWorkspace.titleEn} name="title_en" id={`co-title-en-${p.id}`} required dir="ltr" />
                        <Field label={t.partnerWorkspace.titleAr} name="title_ar" id={`co-title-ar-${p.id}`} dir="rtl" />
                        <Select label={t.partnerWorkspace.city} name="city" id={`co-city-${p.id}`} options={CITIES} lang={lang} required />
                        <Select label={t.partnerWorkspace.stage} name="stage" id={`co-stage-${p.id}`} options={STAGES} lang={lang} required />
                        <Field label={t.partnerWorkspace.deadline} name="deadline" id={`co-deadline-${p.id}`} type="date" required />
                        <Field label={t.programs.cohortStarts} name="starts_at" id={`co-starts-${p.id}`} type="date" />
                        <div className="sm:col-span-2"><TextArea label={t.partnerWorkspace.descriptionEn} name="summary_en" id={`co-sum-en-${p.id}`} required rows={3} dir="ltr" /></div>
                        <div className="sm:col-span-2"><TextArea label={t.partnerWorkspace.descriptionAr} name="summary_ar" id={`co-sum-ar-${p.id}`} rows={3} dir="rtl" /></div>
                        <button className="btn-primary self-start" disabled={!user.email_verified_at}>{t.partnerWorkspace.submit}</button>
                      </form>
                    </details>
                  </div>
                <div className="rounded-xl bg-panel p-lg">
                  <div className="flex items-center gap-sm"><PlusCircle className="size-5 text-coral-text" aria-hidden /><h3 className="font-headline text-title-md">{t.partnerWorkspace.submitOpportunity}</h3></div>
                  <p className="mt-xs text-body-md text-on-surface-muted">{t.partnerWorkspace.reviewNote}</p>
                  <form action={submitPartnerOpportunityAction} className="mt-base grid gap-sm">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="partner_id" value={p.id} />
                    <Field label={t.partnerWorkspace.titleEn} name="title_en" id={`partner-title-en-${p.id}`} required />
                    <Field label={t.partnerWorkspace.titleAr} name="title_ar" id={`partner-title-ar-${p.id}`} dir="rtl" />
                    <Select label={t.partnerWorkspace.category} name="category" id={`partner-category-${p.id}`} options={OPPORTUNITY_CATEGORIES} lang={lang} required />
                    <Select label={t.partnerWorkspace.city} name="city" id={`partner-city-${p.id}`} options={CITIES} lang={lang} required />
                    <Select label={t.partnerWorkspace.stage} name="stage" id={`partner-stage-${p.id}`} options={{ any: { en: "Any stage", ar: "جميع المراحل" }, ...STAGES }} lang={lang} required />
                    <Field label={t.partnerWorkspace.deadline} name="deadline" id={`partner-deadline-${p.id}`} type="date" required />
                    <fieldset>
                      <legend className="label">{t.apply.mode}</legend>
                      <div className="flex flex-col gap-xs">
                        {(["native", "external"] as const).map((m) => (
                          <label key={m} className="flex items-center gap-sm text-body-md">
                            <input type="radio" name="apply_mode" value={m} defaultChecked={m === "native"} className="size-5 accent-deep-teal" />
                            {t.apply[m]}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <Field label={`${t.partnerWorkspace.applyUrl} (${t.apply.external})`} name="apply_url" id={`partner-apply-url-${p.id}`} type="url" dir="ltr" placeholder="https://" />
                    <TextArea label={t.partnerWorkspace.descriptionEn} name="description_en" id={`partner-description-en-${p.id}`} required rows={3} />
                    <TextArea label={t.partnerWorkspace.descriptionAr} name="description_ar" id={`partner-description-ar-${p.id}`} dir="rtl" rows={3} />
                    <button className="btn-primary mt-xs" disabled={!user.email_verified_at}>{t.partnerWorkspace.submit}</button>
                  </form>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
