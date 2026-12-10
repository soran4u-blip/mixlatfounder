import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, Ban, Compass, Scale } from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { contactAction } from "@/lib/actions";
import { CONTACT_TOPICS } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { getCurrentUser } from "@/lib/auth";
import { Notice, PageHeader, RequiredNote } from "@/components/ui";
import { Field, Honeypot, Select, TextArea } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).about;
  return { title: t.title, description: t.intro };
}

export default async function AboutPage({ params, searchParams }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const dict = getDictionary(lang);
  const t = dict.about;
  const error = formMessage(first(sp.error), lang);
  const draft = error ? await takeDraft(`/${lang}/about`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  const user = await getCurrentUser();
  const topic = d.topic ?? (["general", "support", "press", "data", "correction"].includes(first(sp.topic) ?? "") ? first(sp.topic) : undefined);

  return (
    <div className="container-page">
      <PageHeader title={t.title} intro={t.intro} />
      <div className="grid gap-lg lg:grid-cols-2">
        <section className="card" data-reveal>
          <h2 className="flex items-center gap-sm font-headline text-title-lg"><Compass className="size-5 text-coral-text" aria-hidden />{t.missionTitle}</h2>
          <p className="mt-sm text-body-md text-on-surface-muted">{t.mission}</p>
        </section>
        <section className="card" data-reveal>
          <h2 className="flex items-center gap-sm font-headline text-title-lg"><Ban className="size-5 text-coral-text" aria-hidden />{t.notTitle}</h2>
          <ul className="mt-sm list-disc ps-lg text-body-md text-on-surface-muted">{t.not.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <section className="card" data-reveal>
          <h2 className="flex items-center gap-sm font-headline text-title-lg"><BadgeCheck className="size-5 text-coral-text" aria-hidden />{t.verifyTitle}</h2>
          <p className="mt-sm text-body-md text-on-surface-muted">{t.verify}</p>
        </section>
        <section className="card" data-reveal>
          <h2 className="flex items-center gap-sm font-headline text-title-lg"><Scale className="size-5 text-coral-text" aria-hidden />{t.govTitle}</h2>
          <ul className="mt-sm list-disc ps-lg text-body-md text-on-surface-muted">{t.gov.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>

      <section id="contact" className="mt-3xl grid scroll-mt-24 gap-lg border-t border-outline pt-3xl lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-headline text-headline-md">{t.contactTitle}</h2>
          <p className="mt-sm text-body-md text-on-surface-muted">{t.contactIntro}</p>
        </div>
        <div>
          {first(sp.sent) && <div className="mb-base"><Notice kind="success">{t.sent}</Notice></div>}
          {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
          <form key={draft?.token} action={contactAction} className="card relative grid gap-base sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Honeypot />
            <div className="sm:col-span-2"><RequiredNote lang={lang} /></div>
            <Field label={dict.common.name} name="name" defaultValue={d.name ?? user?.name} required autoComplete="name" />
            <Field label={dict.common.email} name="email" type="email" defaultValue={d.email ?? user?.email} required autoComplete="email" dir="ltr" />
            <div className="sm:col-span-2"><Select label={t.topic} name="topic" options={CONTACT_TOPICS} lang={lang} defaultValue={topic} required /></div>
            <div className="sm:col-span-2"><TextArea label={t.message} name="message" defaultValue={d.message} required rows={5} /></div>
            <div className="sm:col-span-2"><button className="btn-primary">{dict.common.submit}</button></div>
          </form>
        </div>
      </section>
    </div>
  );
}
