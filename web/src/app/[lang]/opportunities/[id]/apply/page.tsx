import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { applyToOpportunityAction } from "@/lib/actions";
import type { Opportunity } from "@/lib/data";
import { CITIES, OPPORTUNITY_CATEGORIES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, RequiredNote } from "@/components/ui";
import { Field, Honeypot, TextArea } from "@/components/form-bits";

const load = (id: string) =>
  db().prepare("SELECT * FROM opportunities WHERE id = ? AND status = 'published' AND apply_mode = 'native'").get(Number(id)) as Opportunity | undefined;

export async function generateMetadata({ params }: PageProps<"/[lang]/opportunities/[id]/apply">): Promise<Metadata> {
  const { lang, id } = await params;
  const o = isLocale(lang) ? load(id) : undefined;
  return o && isLocale(lang) ? { title: `${getDictionary(lang).apply.title}: ${pick(o, "title", lang)}` } : {};
}

export default async function ApplyPage({ params, searchParams }: PageProps<"/[lang]/opportunities/[id]/apply">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const o = load(id);
  if (!o) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const error = formMessage(first(sp.error), lang);
  const draft = error ? await takeDraft(`/${lang}/opportunities/${o.id}/apply`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  const open = o.deadline >= new Date().toISOString().slice(0, 10);
  return (
    <div className="container-page grid max-w-[64rem] gap-lg py-2xl lg:grid-cols-[1fr_1.3fr]">
      <section>
        <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">{label(OPPORTUNITY_CATEGORIES, o.category, lang)}</p>
        <h1 className="mt-xs font-headline text-headline-md">{pick(o, "title", lang)}</h1>
        <p className="mt-xs text-body-md text-on-surface-subtle">{o.org_name} · {label(CITIES, o.city, lang)}</p>
        <p className="mt-base whitespace-pre-line text-body-md text-on-surface-muted">{pick(o, "description", lang)}</p>
        <p className="mt-base font-headline text-label-lg">{t.common.deadline}: {formatDate(o.deadline, lang, { dateStyle: "long" })}</p>
      </section>
      <section>
        {first(sp.sent) ? (
          <Notice kind="success">{t.apply.sent}</Notice>
        ) : !open ? (
          <Notice kind="warning">{t.apply.closed}</Notice>
        ) : (
          <form key={draft?.token} action={applyToOpportunityAction} className="card relative flex flex-col gap-base">
            <h2 className="font-headline text-title-lg">{t.apply.title}</h2>
            <p className="text-body-md text-on-surface-muted">{t.apply.intro}</p>
            {error && <Notice kind="error">{error}</Notice>}
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="opportunity_id" value={o.id} />
            <Honeypot />
            <RequiredNote lang={lang} />
            <Field label={t.common.name} name="name" defaultValue={d.name ?? user?.name} required autoComplete="name" />
            <Field label={t.common.email} name="email" type="email" defaultValue={d.email ?? user?.email} required autoComplete="email" dir="ltr" />
            <Field label={`${t.common.phone} (${t.common.optional})`} name="phone" type="tel" defaultValue={d.phone ?? user?.phone} autoComplete="tel" dir="ltr" />
            <Field label={t.apply.link} name="link" type="url" defaultValue={d.link} placeholder="https://" dir="ltr" />
            <TextArea label={t.apply.message} name="message" defaultValue={d.message} required rows={6} />
            <button className="btn-primary">{t.apply.send}</button>
          </form>
        )}
      </section>
    </div>
  );
}
