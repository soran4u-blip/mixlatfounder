import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { listCohorts, listMediaItems, listMentors } from "@/lib/data";
import {
  cohortApplicationStatusAction,
  cohortStatusAction,
  mediaItemStatusAction,
  mentorStatusAction,
  saveCohortAction,
  saveMediaItemAction,
  saveMentorAction,
} from "@/lib/actions";
import { CITIES, COHORT_APP_STATUSES, MENTOR_EXPERTISE, STAGES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice, SampleTag } from "@/components/ui";
import { Field, Select, TextArea } from "@/components/form-bits";
import { MentorFields } from "@/components/mentor-fields";

export default async function AdminProgramsPage({ params, searchParams }: PageProps<"/[lang]/admin/programs">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const dict = getDictionary(lang);
  const t = dict.adminPrograms;
  const error = formMessage(first(sp.error), lang);

  const mentors = listMentors(true);
  const mediaItems = listMediaItems(true);
  const cohorts = listCohorts(true);
  const partners = db().prepare("SELECT id, name_en, name_ar FROM partners ORDER BY name_en").all() as {
    id: number; name_en: string; name_ar: string | null;
  }[];
  const cohortApps = db().prepare(
    `SELECT ca.id, ca.cohort_id, ca.startup_name, ca.stage, ca.city, ca.traction, ca.pitch, ca.status, ca.note, ca.created_at,
            u.name AS applicant_name, u.email AS applicant_email, c.title_en AS cohort_en, c.title_ar AS cohort_ar
     FROM cohort_applications ca
     JOIN users u ON u.id = ca.user_id
     JOIN cohorts c ON c.id = ca.cohort_id
     ORDER BY ca.created_at DESC LIMIT 80`
  ).all() as {
    id: number; cohort_id: number; startup_name: string; stage: string; city: string; traction: string | null;
    pitch: string; status: string; note: string | null; created_at: string; applicant_name: string; applicant_email: string;
    cohort_en: string; cohort_ar: string | null;
  }[];

  return (
    <div className="flex flex-col gap-xl">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.title}</h1>
      {first(sp.saved) && <Notice kind="success">{dict.account.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      {/* Mentors Section */}
      <section className="flex flex-col gap-base">
        <h2 className="font-headline text-headline-md">{t.mentors}</h2>
        <div className="grid gap-base md:grid-cols-2">
          {mentors.map((m) => (
            <div key={m.id} className="card flex flex-col justify-between gap-sm">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <p className="font-headline text-title-md">
                    {lang === "ar" ? m.nameAr : m.nameEn} <SampleTag show={m.isSample ?? 0} lang={lang} />
                  </p>
                  <span className="chip">{m.status === "vetted" ? t.vetted : m.status === "archived" ? t.archived : t.pending}</span>
                </div>
                <p className="text-body-md text-on-surface-muted">{lang === "ar" ? m.roleAr : m.roleEn}</p>
                <p className="mt-xs text-label-md text-on-surface-subtle">
                  {label(MENTOR_EXPERTISE, m.expertise, lang)} · {label(CITIES, m.city, lang)} · {lang === "ar" ? m.availabilityAr : m.availabilityEn}
                </p>
              </div>
              {m.evidence && m.status === "pending" && (
                <p className="rounded-md bg-surface-subtle p-sm text-body-md text-on-surface-muted"><strong>{dict.mentorForm.evidenceLabel}:</strong> {m.evidence}</p>
              )}
              <form action={mentorStatusAction} className="flex flex-wrap items-end gap-xs border-t border-outline pt-sm">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="id" value={m.id} />
                {m.status === "pending" && (
                  <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-label-md text-on-surface-subtle">
                    {dict.erev.note}
                    <input name="note" maxLength={500} className="field py-xs" />
                  </label>
                )}
                {m.status !== "vetted" && <button name="status" value="vetted" className="btn-teal min-h-9">{t.vetted}</button>}
                {m.status !== "archived" && <button name="status" value="archived" className="btn-ghost min-h-9">{t.archived}</button>}
              </form>
              <details>
                <summary className="cursor-pointer text-label-lg text-deep-teal">{dict.mentorForm.edit}</summary>
                <form action={saveMentorAction} className="mt-sm grid gap-sm sm:grid-cols-2">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="status" value={m.status} />
                  <Field label={dict.pdir.nameEn} name="name_en" id={`am-name-en-${m.id}`} defaultValue={m.nameEn} required />
                  <Field label={dict.pdir.nameAr} name="name_ar" id={`am-name-ar-${m.id}`} defaultValue={m.nameAr} dir="rtl" />
                  <MentorFields lang={lang} idp={`am-${m.id}`} v={{ role_en: m.roleEn, role_ar: m.roleAr, expertise: m.expertise, city: m.city, bio_en: m.bioEn, bio_ar: m.bioAr, availability_en: m.availabilityEn, availability_ar: m.availabilityAr }} />
                  <Field label={t.linkEmail} name="link_email" id={`am-link-${m.id}`} type="email" dir="ltr" />
                  <Field label="Brand color" name="brand_color" id={`am-color-${m.id}`} defaultValue={m.brandColor ?? "#131313"} dir="ltr" />
                  <div className="sm:col-span-2"><button className="btn-primary">{dict.common.save}</button></div>
                </form>
              </details>
            </div>
          ))}
        </div>

        <details className="card">
          <summary className="cursor-pointer font-headline text-title-md text-deep-teal">{t.addMentor}</summary>
          <form action={saveMentorAction} className="mt-base grid gap-sm sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Field label={dict.pdir.nameEn} name="name_en" required />
            <Field label={dict.pdir.nameAr} name="name_ar" dir="rtl" />
            <Field label="Role (EN)" name="role_en" required />
            <Field label="Role (AR)" name="role_ar" dir="rtl" />
            <Select label="Expertise" name="expertise" options={MENTOR_EXPERTISE} lang={lang} required />
            <Select label={dict.common.city} name="city" options={CITIES} lang={lang} required />
            <Field label="Availability (EN)" name="availability_en" required defaultValue="2 slots / week" />
            <Field label="Availability (AR)" name="availability_ar" dir="rtl" defaultValue="جلستان أسبوعيًا" />
            <Field label={t.linkEmail} name="link_email" type="email" dir="ltr" />
            <Field label="Brand color" name="brand_color" defaultValue="#131313" dir="ltr" />
            <div className="sm:col-span-2"><TextArea label="Bio (EN)" name="bio_en" required rows={2} /></div>
            <div className="sm:col-span-2"><TextArea label="Bio (AR)" name="bio_ar" dir="rtl" rows={2} /></div>
            <div className="sm:col-span-2"><button className="btn-primary">{t.addMentor}</button></div>
          </form>
        </details>
      </section>

      {/* Media & Toolkits Section */}
      <section className="flex flex-col gap-base">
        <h2 className="font-headline text-headline-md">{t.media}</h2>
        <div className="grid gap-base md:grid-cols-2">
          {mediaItems.map((item) => (
            <div key={item.id} className="card flex flex-col justify-between gap-sm">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <p className="font-headline text-title-md">
                    {lang === "ar" ? item.titleAr : item.titleEn} <SampleTag show={item.isSample ?? 0} lang={lang} />
                  </p>
                  <span className="chip">{item.status === "published" ? t.published : t.draft}</span>
                </div>
                <p className="text-label-md text-coral-text">{lang === "ar" ? item.kindAr : item.kindEn}</p>
                <p className="mt-xs text-body-md text-on-surface-muted">{lang === "ar" ? item.summaryAr : item.summaryEn}</p>
              </div>
              <form action={mediaItemStatusAction} className="flex flex-wrap gap-xs border-t border-outline pt-sm">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="id" value={item.id} />
                {item.status !== "published" ? (
                  <button name="status" value="published" className="btn-teal min-h-9">{t.published}</button>
                ) : (
                  <button name="status" value="draft" className="btn-ghost min-h-9">{t.draft}</button>
                )}
              </form>
            </div>
          ))}
        </div>

        <details className="card">
          <summary className="cursor-pointer font-headline text-title-md text-deep-teal">{t.addMedia}</summary>
          <form action={saveMediaItemAction} className="mt-base grid gap-sm sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Field label={dict.cms.titleEn} name="title_en" required />
            <Field label={dict.cms.titleAr} name="title_ar" dir="rtl" />
            <Field label="Kind label (EN)" name="kind_en" required defaultValue="Ecosystem Guide" />
            <Field label="Kind label (AR)" name="kind_ar" dir="rtl" defaultValue="دليل عملي" />
            <Field label="Guest / Author (EN)" name="guest_en" required />
            <Field label="Guest / Author (AR)" name="guest_ar" dir="rtl" />
            <Field label="Duration / Read (EN)" name="duration_en" required defaultValue="5 min read" />
            <Field label="Duration / Read (AR)" name="duration_ar" dir="rtl" defaultValue="٥ دقائق قراءة" />
            <Field label="External URL (optional)" name="url" type="url" dir="ltr" />
            <Field label="Published date" name="published_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
            <div className="sm:col-span-2"><TextArea label={dict.opportunities.descEn} name="summary_en" required rows={2} /></div>
            <div className="sm:col-span-2"><TextArea label={dict.opportunities.descAr} name="summary_ar" dir="rtl" rows={2} /></div>
            <label className="flex items-center gap-sm text-body-md sm:col-span-2">
              <input type="checkbox" name="sponsored" className="size-4" />
              <span>{dict.programs.sponsoredLabel}</span>
            </label>
            <div className="sm:col-span-2"><button className="btn-primary">{t.addMedia}</button></div>
          </form>
        </details>
      </section>

      {/* Cohorts & Cohort Applications */}
      <section className="flex flex-col gap-base">
        <h2 className="font-headline text-headline-md">{t.cohorts}</h2>
        <div className="grid gap-base md:grid-cols-2">
          {cohorts.map((c) => (
            <div key={c.id} className="card flex flex-col justify-between gap-sm">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <p className="font-headline text-title-md">
                    {lang === "ar" ? c.titleAr : c.titleEn} <SampleTag show={c.isSample} lang={lang} />
                  </p>
                  <span className="chip">{c.status === "open" ? t.open : c.status === "pending" ? statusLabel("pending", lang) : t.closed}</span>
                </div>
                <p className="text-label-md text-on-surface-subtle">
                  {label(CITIES, c.city, lang)} · {label(STAGES, c.stage, lang)} · {formatDate(c.deadline, lang)}
                </p>
              </div>
              <form action={cohortStatusAction} className="flex gap-xs border-t border-outline pt-sm">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="id" value={c.id} />
                {c.status !== "open" ? (
                  <button name="status" value="open" className="btn-teal min-h-9">{t.open}</button>
                ) : (
                  <button name="status" value="closed" className="btn-ghost min-h-9">{t.closed}</button>
                )}
              </form>
            </div>
          ))}
        </div>

        <details className="card">
          <summary className="cursor-pointer font-headline text-title-md text-deep-teal">{t.addCohort}</summary>
          <form action={saveCohortAction} className="mt-base grid gap-sm sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Field label={dict.cms.titleEn} name="title_en" required />
            <Field label={dict.cms.titleAr} name="title_ar" dir="rtl" />
            <Select label={dict.common.city} name="city" options={CITIES} lang={lang} required />
            <Select label={dict.common.stage} name="stage" options={STAGES} lang={lang} required />
            <Field label={dict.common.deadline} name="deadline" type="date" required />
            <Field label={dict.programs.cohortStarts} name="starts_at" type="date" />
            <div className="sm:col-span-2">
              <label htmlFor="cohort-partner" className="label">{dict.partners.org} ({dict.common.optional})</label>
              <select id="cohort-partner" name="partner_id" className="field">
                <option value="">Mixlat</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>{pick(p, "name", lang)}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2"><TextArea label={dict.opportunities.descEn} name="summary_en" required rows={2} /></div>
            <div className="sm:col-span-2"><TextArea label={dict.opportunities.descAr} name="summary_ar" dir="rtl" rows={2} /></div>
            <div className="sm:col-span-2"><button className="btn-primary">{t.addCohort}</button></div>
          </form>
        </details>

        <div className="card">
          <h3 className="font-headline text-title-md">{dict.partnerOps.cohortsTitle}</h3>
          {cohortApps.length ? (
            <ul className="mt-sm flex flex-col divide-y divide-outline">
              {cohortApps.map((ca) => (
                <li key={ca.id} className="flex flex-col gap-sm py-md">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <div>
                      <p className="font-headline text-label-lg">
                        {ca.startup_name} — {(lang === "ar" ? ca.cohort_ar : null) ?? ca.cohort_en}
                      </p>
                      <p className="text-label-md text-on-surface-subtle">
                        {ca.applicant_name} (<span dir="ltr">{ca.applicant_email}</span>) · {label(STAGES, ca.stage, lang)} · {label(CITIES, ca.city, lang)} · {formatDate(ca.created_at, lang)}
                      </p>
                    </div>
                    <span className="chip">{label(COHORT_APP_STATUSES, ca.status, lang)}</span>
                  </div>
                  {ca.traction && <p className="text-label-md text-on-surface-muted">{ca.traction}</p>}
                  <p className="text-body-md text-on-surface-muted">{ca.pitch}</p>
                  <form action={cohortApplicationStatusAction} className="flex flex-wrap items-center gap-xs">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={ca.id} />
                    <input type="hidden" name="back" value={`/${lang}/admin/programs`} />
                    <select name="status" defaultValue={ca.status} className="field max-w-[12rem] py-xs" aria-label={dict.common.status}>
                      {Object.entries(COHORT_APP_STATUSES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                    </select>
                    <input name="note" defaultValue={ca.note ?? ""} placeholder={dict.admin.note} className="field min-w-[12rem] flex-1 py-xs" maxLength={500} />
                    <button className="btn-teal min-h-9 py-xs">{dict.partnerOps.updateStatus}</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-sm"><EmptyState>{dict.partnerOps.noCohortApps}</EmptyState></div>
          )}
        </div>
      </section>
    </div>
  );
}
