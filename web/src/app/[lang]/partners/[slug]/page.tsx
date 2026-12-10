import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { getPartner, type Opportunity } from "@/lib/data";
import { PARTNER_KINDS, label } from "@/lib/taxonomy";
import { OpportunityCard } from "@/components/ui";
import { PartnerLogo } from "@/components/partner-logo";

export async function generateMetadata({ params }: PageProps<"/[lang]/partners/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const p = isLocale(lang) ? getPartner(slug) : undefined;
  return p && isLocale(lang) ? { title: pick(p, "name", lang), description: pick(p, "description", lang).slice(0, 160) } : {};
}

export default async function PartnerPage({ params }: PageProps<"/[lang]/partners/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const p = getPartner(slug);
  if (!p) notFound();
  const t = getDictionary(lang);
  // Open opportunities this organisation posted (matched on the organisation name).
  const opps = db()
    .prepare("SELECT * FROM opportunities WHERE status = 'published' AND deadline >= date('now') AND lower(org_name) IN (lower(?), lower(?)) ORDER BY deadline LIMIT 6")
    .all(p.name_en, p.name_ar ?? p.name_en) as Opportunity[];
  return (
    <div className="container-page max-w-[56rem] py-2xl">
      <Link href={`/${lang}/partners`} className="inline-flex items-center gap-xs text-label-lg text-on-surface-muted underline">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t.pdir.showcase}
      </Link>
      <div className="mt-lg flex flex-col gap-lg sm:flex-row sm:items-center">
        <PartnerLogo p={p} lang={lang} size="lg" />
        <div className="min-w-0">
          <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">{label(PARTNER_KINDS, p.kind, lang)}</p>
          <h1 className="font-headline text-headline-lg">{pick(p, "name", lang)}</h1>
          {p.website && (
            <a href={p.website} target="_blank" rel="noopener noreferrer" className="mt-xs inline-flex items-center gap-xs font-headline text-label-lg underline" dir="ltr">
              {t.pdir.visit} <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </div>
      <section className="card mt-lg">
        <h2 className="section-title">{t.pdir.about}</h2>
        <p className="mt-sm whitespace-pre-line text-body-lg text-on-surface-muted">{pick(p, "description", lang)}</p>
      </section>
      {opps.length > 0 && (
        <section className="mt-lg">
          <h2 className="font-headline text-headline-md">{t.nav.opportunities}</h2>
          <div className="mt-base grid gap-base md:grid-cols-2">
            {opps.map((o) => <OpportunityCard key={o.id} o={o} lang={lang} />)}
          </div>
        </section>
      )}
    </div>
  );
}
