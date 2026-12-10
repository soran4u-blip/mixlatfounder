import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { imageUrl } from "@/lib/image-url";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { publishedAnnouncements } from "@/lib/data";
import { EmptyState, PageHeader } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/news">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).announce;
  return { title: t.news, description: t.newsIntro };
}

export default async function NewsPage({ params }: PageProps<"/[lang]/news">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).announce;
  const rows = publishedAnnouncements(50);
  return (
    <div className="container-page max-w-[48rem]">
      <PageHeader title={t.news} intro={t.newsIntro} />
      {rows.length === 0 ? (
        <EmptyState>{t.none}</EmptyState>
      ) : (
        <ol className="flex flex-col gap-base">
          {rows.map((r) => (
            <li key={r.id} id={`a${r.id}`} className="card scroll-mt-24" data-reveal>
              {r.image_file && (
                <Image src={imageUrl(r.image_file)!} alt={(lang === "ar" ? r.image_alt_ar : null) ?? r.image_alt_en ?? ""} width={r.image_w ?? 1600} height={r.image_h ?? 900} unoptimized className="mb-base h-auto w-full rounded-md" />
              )}
              <p className="text-label-md text-on-surface-subtle">{formatDate(r.published_at ?? r.created_at, lang, { dateStyle: "long" })}</p>
              <h2 className="mt-xs font-headline text-title-lg">{lang === "ar" ? r.title_ar ?? r.title_en : r.title_en}</h2>
              <p className="mt-sm whitespace-pre-line text-body-md text-on-surface-muted">{lang === "ar" ? r.body_ar ?? r.body_en : r.body_en}</p>
              {r.link && (
                <a href={r.link} target="_blank" rel="noopener noreferrer" className="mt-sm inline-flex items-center gap-xs font-headline text-label-lg underline">
                  {t.readMore} <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
