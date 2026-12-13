import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { myStartups } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";
import { submitOpportunityAction } from "@/lib/actions";
import { CITIES, OPPORTUNITY_CATEGORIES, STAGES } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, PageHeader, RequiredNote } from "@/components/ui";
import { Field, Honeypot, Select, TextArea } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/opportunities/submit">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).opportunities.submitTitle } : {};
}

export default async function SubmitOpportunity({ params, searchParams }: PageProps<"/[lang]/opportunities/submit">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const myManaged = user ? myStartups(user.id).filter((s) => s.my_role !== "member") : [];
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/opportunities/submit`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  return (
    <div className="container-page max-w-[48rem]">
      <PageHeader title={t.opportunities.submitTitle} intro={t.opportunities.submitNote} />
      {first(sp.sent) && <div className="mb-base"><Notice kind="success">{t.opportunities.submitted}</Notice></div>}
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      <form key={draft?.token} action={submitOpportunityAction} className="card relative grid gap-base sm:grid-cols-2">
        <input type="hidden" name="lang" value={lang} />
        <Honeypot />
        <div className="sm:col-span-2"><RequiredNote lang={lang} /></div>
        <Field label={t.opportunities.titleEn} name="title_en" defaultValue={d.title_en} required dir="ltr" />
        <Field label={t.opportunities.titleAr} name="title_ar" defaultValue={d.title_ar} dir="rtl" />
        {myManaged.length > 0 && (
          <div className="sm:col-span-2">
            <label htmlFor="startup_id" className="label">{t.opportunities.forStartup}</label>
            <select id="startup_id" name="startup_id" defaultValue={d.startup_id ?? first(sp.startup) ?? ""} className="field" aria-describedby="startup_id-hint">
              <option value="">{t.opportunities.forStartupNone}</option>
              {myManaged.map((s) => <option key={s.id} value={s.id}>{pick(s, "name", lang)}</option>)}
            </select>
            <p id="startup_id-hint" className="mt-1 text-label-md text-on-surface-subtle">{t.opportunities.forStartupHint}</p>
          </div>
        )}
        {myManaged.length > 0 ? (
          <Field label={t.opportunities.orgOptional} name="org_name" defaultValue={d.org_name} />
        ) : (
          <Field label={t.opportunities.org} name="org_name" defaultValue={d.org_name} required />
        )}
        <Select label={t.opportunities.category} name="category" defaultValue={d.category} options={OPPORTUNITY_CATEGORIES} lang={lang} required />
        <Select label={t.common.city} name="city" defaultValue={d.city} options={CITIES} lang={lang} required />
        <Select label={t.opportunities.eligibility} name="stage" defaultValue={d.stage} options={{ any: { en: "Any stage", ar: "أي مرحلة" }, ...STAGES }} lang={lang} />
        <Field label={t.common.deadline} name="deadline" defaultValue={d.deadline} type="date" required />
        <fieldset className="sm:col-span-2">
          <legend className="label">{t.apply.mode}</legend>
          <div className="flex flex-col gap-xs sm:flex-row sm:gap-lg">
            {(["external", "native"] as const).map((m) => (
              <label key={m} className="flex items-center gap-sm text-body-md">
                <input type="radio" name="apply_mode" value={m} defaultChecked={(d.apply_mode ?? "external") === m} className="size-5 accent-deep-teal" />
                {t.apply[m]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={`${t.opportunities.applyUrl} (${t.apply.external})`} name="apply_url" defaultValue={d.apply_url} type="url" placeholder="https://" dir="ltr" />
        <div className="sm:col-span-2"><TextArea label={t.opportunities.descEn} name="description_en" defaultValue={d.description_en} required dir="ltr" /></div>
        <div className="sm:col-span-2"><TextArea label={t.opportunities.descAr} name="description_ar" defaultValue={d.description_ar} dir="rtl" /></div>
        {!user && <Field label={t.common.email} name="contact_email" defaultValue={d.contact_email} type="email" required autoComplete="email" dir="ltr" />}
        <div className="flex items-end sm:col-span-2">
          <button className="btn-primary">{t.common.submit}</button>
        </div>
      </form>
    </div>
  );
}
