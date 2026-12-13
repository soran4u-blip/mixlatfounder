import type { Locale } from "@/lib/i18n";
import { getDictionary } from "@/lib/i18n";
import { CITIES, MENTOR_EXPERTISE } from "@/lib/taxonomy";
import { Field, Select, TextArea } from "./form-bits";

export type MentorValues = Partial<Record<
  "role_en" | "role_ar" | "expertise" | "city" | "bio_en" | "bio_ar" | "availability_en" | "availability_ar", string | null
>>;

/** The editable part of a mentor profile, shared by the application, self-edit and admin forms. `idp` keeps ids unique per form. */
export function MentorFields({ lang, v = {}, idp = "m" }: { lang: Locale; v?: MentorValues; idp?: string }) {
  const t = getDictionary(lang).mentorForm;
  return (
    <>
      <Field label={t.roleEn} name="role_en" id={`${idp}-role-en`} defaultValue={v.role_en} required dir="ltr" />
      <Field label={t.roleAr} name="role_ar" id={`${idp}-role-ar`} defaultValue={v.role_ar} dir="rtl" />
      <Select label={t.expertise} name="expertise" id={`${idp}-expertise`} options={MENTOR_EXPERTISE} lang={lang} defaultValue={v.expertise} required />
      <Select label={getDictionary(lang).common.city} name="city" id={`${idp}-city`} options={CITIES} lang={lang} defaultValue={v.city} required />
      <Field label={t.availEn} name="availability_en" id={`${idp}-avail-en`} defaultValue={v.availability_en ?? "2 slots / week"} required dir="ltr" />
      <Field label={t.availAr} name="availability_ar" id={`${idp}-avail-ar`} defaultValue={v.availability_ar ?? "جلستان أسبوعيًا"} dir="rtl" />
      <div className="sm:col-span-2"><TextArea label={t.bioEn} name="bio_en" id={`${idp}-bio-en`} defaultValue={v.bio_en} required rows={3} dir="ltr" /></div>
      <div className="sm:col-span-2"><TextArea label={t.bioAr} name="bio_ar" id={`${idp}-bio-ar`} defaultValue={v.bio_ar} rows={3} dir="rtl" /></div>
    </>
  );
}
