import { BadgeCheck } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import { saveStartupAction } from "@/lib/actions";
import type { Startup } from "@/lib/data";
import type { Draft } from "@/lib/drafts";
import { BUSINESS_MODELS, CITIES, RAISE_INSTRUMENTS, RAISE_ROUNDS, SECTORS, STAGES, TEAM_SIZES } from "@/lib/taxonomy";
import { Checkbox, Field, Select, TextArea } from "./form-bits";
import { RequiredNote } from "./ui";

export function StartupForm({ lang, s, draft }: { lang: Locale; s?: Startup; draft?: Draft | null }) {
  const d: Record<string, string> = draft?.values ?? {};
  // After a rejected submit, an unticked box is simply absent from the draft.
  const checked = (name: string, fallback: boolean) => (draft ? d[name] === "on" : fallback);
  const t = getDictionary(lang);
  const f = t.startupForm;
  const canRequest = !s || s.verification === "self_reported" || s.verification === "rejected";
  return (
    <form key={draft?.token} action={saveStartupAction} className="flex flex-col gap-lg">
      <input type="hidden" name="lang" value={lang} />
      {s && <input type="hidden" name="id" value={s.id} />}
      <RequiredNote lang={lang} />
      <section className="card grid gap-base sm:grid-cols-2">
        <Field label={f.nameEn} name="name_en" required defaultValue={d.name_en ?? s?.name_en} dir="ltr" />
        <Field label={f.nameAr} name="name_ar" defaultValue={d.name_ar ?? s?.name_ar} dir="rtl" />
        <Field label={f.taglineEn} name="tagline_en" required defaultValue={d.tagline_en ?? s?.tagline_en} dir="ltr" />
        <Field label={f.taglineAr} name="tagline_ar" defaultValue={d.tagline_ar ?? s?.tagline_ar} dir="rtl" />
        <TextArea label={f.aboutEn} name="about_en" required defaultValue={d.about_en ?? s?.about_en} dir="ltr" rows={5} />
        <TextArea label={f.aboutAr} name="about_ar" defaultValue={d.about_ar ?? s?.about_ar} dir="rtl" rows={5} />
      </section>
      <section className="card grid gap-base sm:grid-cols-3">
        <Select label={t.common.sector} name="sector" options={SECTORS} lang={lang} required defaultValue={d.sector ?? s?.sector} />
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} required defaultValue={d.city ?? s?.city} />
        <Select label={t.common.stage} name="stage" options={STAGES} lang={lang} required defaultValue={d.stage ?? s?.stage} />
        <Select label={t.common.teamSize} name="team_size" options={TEAM_SIZES} lang={lang} required defaultValue={d.team_size ?? s?.team_size} />
        <Select label={t.common.model} name="business_model" options={BUSINESS_MODELS} lang={lang} required defaultValue={d.business_model ?? s?.business_model} />
        <Field label={f.founded} name="founded_year" type="number" defaultValue={d.founded_year ?? s?.founded_year} />
        <Field label={t.common.website} name="website" type="url" defaultValue={d.website ?? s?.website} placeholder="https://" dir="ltr" />
        {!s && <Field label={f.yourTitle} name="my_title" defaultValue={d.my_title} placeholder="Founder & CEO" />}
      </section>
      <section className="card flex flex-col gap-base">
        <div className="flex gap-md rounded-md bg-teal-tint p-md text-deep-teal">
          <BadgeCheck className="size-6 shrink-0" aria-hidden />
          <p className="text-body-md">{f.verificationNote}</p>
        </div>
        <div className="grid gap-base sm:grid-cols-2">
          <Field label={f.registration} name="registration_no" defaultValue={d.registration_no ?? s?.registration_no} dir="ltr" />
          <Field label={f.affiliation} name="affiliation" defaultValue={d.affiliation ?? s?.affiliation} />
        </div>
        <Checkbox name="fundraising" label={f.fundraising} defaultChecked={checked("fundraising", !!s?.fundraising_status)} />
        <fieldset className="grid gap-base rounded-md border border-outline p-md sm:grid-cols-2">
          <legend className="px-xs text-label-lg text-on-surface-muted">{f.raiseDetails}</legend>
          <Select label={f.raiseRound} name="raise_round" options={RAISE_ROUNDS} lang={lang} defaultValue={d.raise_round ?? s?.raise_round} includeEmpty emptyLabel="—" />
          <Field label={f.raiseAmount} name="raise_amount_usd" type="number" defaultValue={d.raise_amount_usd ?? s?.raise_amount_usd ?? undefined} dir="ltr" />
          <Select label={f.raiseInstrument} name="raise_instrument" options={RAISE_INSTRUMENTS} lang={lang} defaultValue={d.raise_instrument ?? s?.raise_instrument} includeEmpty emptyLabel="—" />
          <Field label={f.raiseValuation} name="raise_valuation_usd" type="number" defaultValue={d.raise_valuation_usd ?? s?.raise_valuation_usd ?? undefined} dir="ltr" />
          <Field label={f.raiseClose} name="raise_close" type="date" defaultValue={d.raise_close ?? s?.raise_close ?? undefined} />
          <div className="sm:col-span-2"><TextArea label={f.raiseTraction} name="raise_traction" defaultValue={d.raise_traction ?? s?.raise_traction} rows={2} /></div>
          <div className="sm:col-span-2"><TextArea label={f.raiseUse} name="raise_use" defaultValue={d.raise_use ?? s?.raise_use} rows={2} /></div>
          <p className="text-label-md text-on-surface-subtle sm:col-span-2">{f.raiseNote}</p>
        </fieldset>
        {canRequest && <Checkbox name="request_verification" label={f.requestVerification} defaultChecked={checked("request_verification", !s)} />}
        {s?.verification_note && <p className="text-body-md text-on-surface-subtle">{s.verification_note}</p>}
      </section>
      <div><button className="btn-primary h-11 px-xl">{t.common.save}</button></div>
    </form>
  );
}
