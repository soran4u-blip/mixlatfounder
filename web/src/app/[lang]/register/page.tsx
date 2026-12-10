import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { registerAction } from "@/lib/actions";
import { CITIES } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, RequiredNote } from "@/components/ui";
import { Checkbox, Field, Honeypot, Select } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/register">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).auth.register, robots: { index: false } } : {};
}

export default async function RegisterPage({ params, searchParams }: PageProps<"/[lang]/register">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (await getCurrentUser()) redirect(`/${lang}/account`);
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/register`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  return (
    <div className="container-page flex justify-center pt-2xl">
      <div className="card w-full max-w-[32rem] p-xl">
        <h1 className="font-headline text-headline-md text-deep-teal">{t.auth.registerTitle}</h1>
        {error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
        <form key={draft?.token} action={registerAction} className="relative mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="next" value={(() => { const n = first(sp.next) ?? d.next ?? ""; return n.startsWith(`/${lang}/`) ? n : ""; })()} />
          <Honeypot />
          <RequiredNote lang={lang} />
          <Field label={t.common.name} name="name" defaultValue={d.name} required autoComplete="name" />
          <Field label={t.common.email} name="email" defaultValue={d.email} type="email" required autoComplete="email" dir="ltr" />
          <Field label={t.common.password} name="password" defaultValue={d.password} type="password" required autoComplete="new-password" dir="ltr" hint={t.auth.weak} />
          <Select label={t.common.city} name="city" defaultValue={d.city} options={CITIES} lang={lang} includeEmpty />
          <fieldset>
            <legend className="label">{t.auth.iAm}</legend>
            <div className="flex flex-col gap-sm sm:flex-row">
              {(["founder", "member"] as const).map((r) => (
                <label key={r} className="flex flex-1 cursor-pointer items-center gap-sm rounded-md border border-outline-strong p-md has-[:checked]:border-deep-teal has-[:checked]:bg-teal-tint">
                  <input type="radio" name="role" value={r} defaultChecked={(d.role ?? "founder") === r} className="accent-deep-teal" />
                  <span className="font-headline text-label-lg">{r === "founder" ? t.auth.founderRole : t.auth.memberRole}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Checkbox name="consent_terms" label={t.auth.consentTerms} required defaultChecked={d.consent_terms === "on"} />
          <Checkbox name="consent_marketing" label={t.auth.consentMarketing} defaultChecked={d.consent_marketing === "on"} />
          <button className="btn-primary h-11">{t.auth.register}</button>
        </form>
        <p className="mt-lg text-center text-body-md text-on-surface-subtle">
          {t.auth.haveAccount}{" "}
          <Link href={`/${lang}/login`} className="font-headline text-deep-teal underline">{t.auth.login}</Link>
        </p>
      </div>
    </div>
  );
}
