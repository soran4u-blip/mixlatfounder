import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Handshake, Megaphone, Scale } from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { partnerInquiryAction } from "@/lib/actions";
import { INQUIRY_KINDS } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import Link from "next/link";
import Image from "next/image";
import { Notice, PageHeader, RequiredNote } from "@/components/ui";
import { PartnerLogo } from "@/components/partner-logo";
import { publishedPartners } from "@/lib/data";
import { PARTNER_KINDS, label } from "@/lib/taxonomy";
import { pick } from "@/lib/i18n";
import { Field, Honeypot, Select, TextArea } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/partners">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).partners.title } : {};
}

export default async function PartnersPage({ params, searchParams }: PageProps<"/[lang]/partners">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/partners`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  const partners = publishedPartners();
  const why = [
    { Icon: Handshake, title: t.partners.why1, body: t.partners.why1b },
    { Icon: Megaphone, title: t.partners.why2, body: t.partners.why2b },
    { Icon: Scale, title: t.partners.why3, body: t.partners.why3b },
  ];
  return (
    <div className="container-page">
      <PageHeader title={t.partners.title} intro={t.partners.intro}>
        <Link href={`/${lang}/investors`} className="btn-ghost">{t.investors.title}</Link>
      </PageHeader>
      <div className="mb-2xl overflow-hidden rounded-3xl border border-outline bg-panel">
        <div className="aspect-[21/9] w-full overflow-hidden">
          <Image
            src="/images/mixlat_hub_architecture_1796931697258.webp"
            alt={t.programs.hubAlt}
            width={1600}
            height={680}
            unoptimized
            className="h-full w-full object-cover"
          />
        </div>
      </div>
      {partners.length > 0 && (
        <section aria-labelledby="showcase" className="mb-2xl">
          <h2 id="showcase" className="font-headline text-headline-md">{t.pdir.showcase}</h2>
          <p className="mt-xs text-body-md text-on-surface-muted">{t.pdir.showcaseIntro}</p>
          <ul className="mt-lg grid grid-cols-2 gap-base sm:grid-cols-3 lg:grid-cols-4" data-reveal="stagger">
            {partners.map((p) => (
              <li key={p.id}>
                <Link href={`/${lang}/partners/${p.slug}`} className="card-link flex h-full flex-col items-center gap-sm text-center">
                  <PartnerLogo p={p} lang={lang} size="lg" />
                  <span className="font-headline text-title-md">{pick(p, "name", lang)}</span>
                  <span className="text-label-md text-on-surface-subtle">{label(PARTNER_KINDS, p.kind, lang)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-lg lg:grid-cols-[1fr_1.2fr]">
        <ul className="flex flex-col gap-base">
          {why.map(({ Icon, title, body }) => (
            <li key={title} className="card flex gap-base">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-coral-tint text-coral-text"><Icon className="size-6" aria-hidden /></span>
              <div><h2 className="font-headline text-title-md text-deep-teal">{title}</h2><p className="text-body-md text-on-surface-muted">{body}</p></div>
            </li>
          ))}
        </ul>
        <div>
          {first(sp.sent) && <div className="mb-base"><Notice kind="success">{t.partners.sent}</Notice></div>}
          {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
          <form key={draft?.token} action={partnerInquiryAction} className="card relative grid gap-base sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Honeypot />
            <div className="sm:col-span-2"><RequiredNote lang={lang} /></div>
            <Field label={t.partners.org} name="org_name" defaultValue={d.org_name} required autoComplete="organization" />
            <Select label={t.partners.kinds} name="kind" defaultValue={d.kind} options={INQUIRY_KINDS} lang={lang} required />
            <Field label={t.partners.contact} name="contact_name" defaultValue={d.contact_name} required autoComplete="name" />
            <Field label={t.common.email} name="email" defaultValue={d.email} type="email" required autoComplete="email" dir="ltr" />
            <Field label={`${t.common.phone} (${t.common.optional})`} name="phone" defaultValue={d.phone} type="tel" autoComplete="tel" dir="ltr" />
            <div className="sm:col-span-2"><TextArea label={t.partners.message} name="message" defaultValue={d.message} required rows={5} /></div>
            <div className="sm:col-span-2"><button className="btn-primary">{t.common.submit}</button></div>
          </form>
        </div>
      </div>
    </div>
  );
}
