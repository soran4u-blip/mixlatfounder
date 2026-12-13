import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExternalLink, FileLock2, ShieldAlert } from "lucide-react";
import { db, nowIso } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { EmptyState } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type DeckLinkView = {
  id: number;
  startup_id: number;
  recipient_email: string;
  recipient_name: string | null;
  expires_at: string;
  revoked_at: string | null;
  slug: string;
  name_en: string;
  name_ar: string | null;
  tagline_en: string;
  tagline_ar: string | null;
  deck_file: string | null;
};

export default async function WatermarkedDeckPage({ params }: PageProps<"/[lang]/deck/[token]">) {
  const { lang, token } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const link = db().prepare(
    `SELECT dl.id, dl.startup_id, dl.recipient_email, dl.recipient_name, dl.expires_at, dl.revoked_at,
            s.slug, s.name_en, s.name_ar, s.tagline_en, s.tagline_ar, s.deck_file
     FROM deck_links dl JOIN startups s ON s.id = dl.startup_id
     WHERE dl.token = ?`
  ).get(token) as DeckLinkView | undefined;

  const valid = !!link && !link.revoked_at && link.expires_at > nowIso() && !!link.deck_file;

  if (!valid) {
    return (
      <div className="container-page max-w-[44rem] py-2xl">
        <EmptyState action={<Link href={`/${lang}/startups`} className="btn-primary">{t.deckShare.backDirectory}</Link>}>
          {t.deckShare.unavailable}
        </EmptyState>
      </div>
    );
  }

  const recipientLabel = link.recipient_name ? `${link.recipient_name} (${link.recipient_email})` : link.recipient_email;
  const bannerText = t.deckShare.watermarkBanner
    .replace("{recipient}", recipientLabel)
    .replace("{expires}", formatDate(link.expires_at, lang));
  const pdfUrl = `/api/v1/deck/${encodeURIComponent(token)}`;

  return (
    <div className="container-page py-xl">
      <div className="flex flex-wrap items-start justify-between gap-base">
        <div>
          <p className="flex items-center gap-xs font-headline text-label-md uppercase tracking-wide text-coral-text">
            <FileLock2 className="size-4" aria-hidden /> {t.deck.title}
          </p>
          <h1 className="mt-xs font-headline text-headline-md text-deep-teal">{pick(link, "name", lang)}</h1>
          <p className="mt-xs text-body-md text-on-surface-muted">{pick(link, "tagline", lang)}</p>
        </div>
        <div className="flex flex-wrap gap-sm">
          <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="btn-primary">
            <ExternalLink className="size-4" aria-hidden /> {t.deck.view}
          </a>
          <Link href={`/${lang}/startups/${link.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
        </div>
      </div>

      <div className="mt-base flex flex-col gap-sm rounded-xl border border-coral-border bg-coral-tint/40 p-base text-body-md text-on-surface">
        <p className="font-headline text-label-lg text-coral-text" dir="auto">{bannerText}</p>
        <p className="flex items-start gap-xs text-label-md text-on-surface-muted">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t.investors.firewall}</span>
        </p>
      </div>

      <div className="relative mt-lg overflow-hidden rounded-2xl border border-outline bg-surface shadow-card">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex select-none flex-wrap items-center justify-around gap-12 overflow-hidden opacity-[0.12]"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <span
              key={idx}
              className="-rotate-24 font-headline text-title-md font-bold text-deep-teal"
              dir="ltr"
            >
              MIXLAT · {link.recipient_email}
            </span>
          ))}
        </div>
        <iframe
          src={`${pdfUrl}#toolbar=0`}
          title={`${pick(link, "name", lang)} — ${t.deck.title}`}
          className="h-[72vh] min-h-[520px] w-full bg-white"
        />
      </div>
    </div>
  );
}
