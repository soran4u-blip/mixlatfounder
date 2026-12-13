import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { canManageStartup, getStartupById, isBookmarked, type Opportunity } from "@/lib/data";
import { CITIES, OPPORTUNITY_CATEGORIES, STAGES, label } from "@/lib/taxonomy";
import { DeadlinePill, Notice, SampleTag } from "@/components/ui";
import { BookmarkButton } from "@/components/bookmark-button";
import { ShareButton } from "@/components/share-button";

type Row = Opportunity & { submitted_by: number | null; review_note?: string | null; startup_slug: string | null; startup_name_en: string | null; startup_name_ar: string | null };

const load = (id: string) =>
  db()
    .prepare(
      `SELECT o.*, s.slug AS startup_slug, s.name_en AS startup_name_en, s.name_ar AS startup_name_ar
       FROM opportunities o LEFT JOIN startups s ON s.id = o.startup_id WHERE o.id = ?`,
    )
    .get(Number(id)) as Row | undefined;

export async function generateMetadata({ params }: PageProps<"/[lang]/opportunities/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  const o = isLocale(lang) ? load(id) : undefined;
  if (!o || !isLocale(lang) || o.status !== "published") return { robots: { index: false } };
  return { title: pick(o, "title", lang), description: pick(o, "description", lang).slice(0, 160) };
}

/** One opportunity in full: what it is, who offers it, the deadline, and how to apply. */
export default async function OpportunityPage({ params }: PageProps<"/[lang]/opportunities/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const o = load(id);
  if (!o) notFound();
  const user = await getCurrentUser();
  // Unpublished items are visible only to the people who can act on them.
  const canSeeDraft =
    !!user && (o.submitted_by === user.id || hasRole(user, "admin", "editor") || (!!o.startup_id && canManageStartup(user, getStartupById(o.startup_id))));
  if (o.status !== "published" && !canSeeDraft) notFound();
  const t = getDictionary(lang);
  const open = o.deadline >= new Date().toISOString().slice(0, 10);
  const Back = lang === "ar" ? ArrowRight : ArrowLeft;
  const bookmarked = user ? isBookmarked(user.id, "opportunity", o.id) : false;
  const applied = user
    ? (db().prepare("SELECT status FROM opportunity_applications WHERE opportunity_id = ? AND (user_id = ? OR email = ?)").get(o.id, user.id, user.email) as { status: string } | undefined)
    : undefined;
  const title = pick(o, "title", lang);

  return (
    <div className="container-page max-w-[56rem] py-xl">
      <Link href={`/${lang}/opportunities`} className="inline-flex items-center gap-xs text-label-lg text-on-surface-muted hover:text-on-surface hover:underline">
        <Back className="size-4" aria-hidden /> {t.opportunities.all}
      </Link>

      {o.status === "pending" && <div className="mt-base"><Notice kind="warning">{t.opportunities.pendingNotice}</Notice></div>}
      {(o.status === "rejected" || o.status === "archived") && (
        <div className="mt-base"><Notice kind="warning">{t.opportunities.rejectedNotice} {statusLabel(o.status, lang)}{o.review_note ? ` — ${o.review_note}` : ""}</Notice></div>
      )}

      <article className="mt-base rounded-2xl border border-outline bg-surface p-lg sm:p-xl">
        <div className="flex flex-wrap items-start justify-between gap-sm">
          <p className="font-headline text-label-md font-semibold text-coral-text">{label(OPPORTUNITY_CATEGORIES, o.category, lang)}</p>
          <DeadlinePill deadline={o.deadline} lang={lang} />
        </div>
        <h1 className="mt-sm font-headline text-headline-md text-on-surface">
          {title} <SampleTag show={o.is_sample} lang={lang} />
        </h1>
        <p className="mt-xs text-body-md text-on-surface-subtle">
          {o.startup_slug ? (
            <Link href={`/${lang}/startups/${o.startup_slug}`} className="font-medium text-on-surface-muted underline-offset-4 hover:underline">
              {lang === "ar" ? (o.startup_name_ar ?? o.org_name) : (o.startup_name_en ?? o.org_name)}
            </Link>
          ) : (
            o.org_name
          )}{" "}
          · {label(CITIES, o.city, lang)}
          {o.stage in STAGES ? <> · {label(STAGES, o.stage, lang)}</> : null}
        </p>

        <div className="mt-lg whitespace-pre-line text-body-lg leading-[1.8] text-on-surface-muted">{pick(o, "description", lang)}</div>

        <p className="mt-lg font-headline text-label-lg tabular-nums">
          {t.common.deadline}: {formatDate(o.deadline, lang, { dateStyle: "long" })}
        </p>

        <div className="mt-lg flex flex-wrap items-center gap-sm border-t border-outline pt-lg">
          {applied ? (
            <Notice kind="success">{t.opportunities.appliedOn} · {statusLabel(applied.status, lang)}</Notice>
          ) : !open ? (
            <Notice kind="warning">{t.opportunities.closedNotice}</Notice>
          ) : o.status !== "published" ? null : o.apply_mode === "native" ? (
            <Link href={`/${lang}/opportunities/${o.id}/apply`} className="btn-primary">{t.common.apply}</Link>
          ) : (
            <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
              {t.common.apply} <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          {o.status === "published" && (
            <>
              <BookmarkButton lang={lang} targetType="opportunity" targetId={o.id} bookmarked={bookmarked} backTo={`/${lang}/opportunities/${o.id}`} signedIn={!!user} />
              <ShareButton title={title} label={t.common.share} copiedLabel={t.common.linkCopied} />
            </>
          )}
        </div>
      </article>
    </div>
  );
}
