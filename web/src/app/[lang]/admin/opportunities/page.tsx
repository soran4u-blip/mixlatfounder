import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { ApplicationsList, type AppRow } from "@/components/applications-list";
import { moderateOpportunityAction } from "@/lib/actions";
import type { Opportunity } from "@/lib/data";
import { OPPORTUNITY_CATEGORIES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { CITIES, STAGES } from "@/lib/taxonomy";
import { EmptyState, Notice } from "@/components/ui";

export default async function AdminOpportunities({ params, searchParams }: PageProps<"/[lang]/admin/opportunities">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const rows = db()
    .prepare("SELECT * FROM opportunities ORDER BY status = 'pending' DESC, created_at DESC LIMIT 200")
    .all() as (Opportunity & { submitter_email: string | null; review_note: string | null })[];
  const error = formMessage(first(sp.error), lang);
  const apps = hasRole(user, "admin")
    ? (db().prepare(`SELECT a.id, o.title_en AS opportunity, a.name, a.email, a.phone, a.link, a.message, a.status, a.created_at
        FROM opportunity_applications a JOIN opportunities o ON o.id = a.opportunity_id ORDER BY a.created_at DESC LIMIT 200`).all() as AppRow[])
    : null;
  const statusStyle: Record<string, string> = {
    pending: "bg-warning-tint text-warning", published: "bg-success-tint text-success",
    rejected: "bg-error-tint text-error", archived: "bg-surface-subtle text-on-surface-subtle",
  };

  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.opportunities}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {rows.length === 0 ? <EmptyState>{t.admin.queueEmpty}</EmptyState> : (
        <ul className="flex flex-col gap-base">
          {rows.map((o) => (
            <li key={o.id} id={`opp-${o.id}`} className="card flex scroll-mt-24 flex-col gap-sm">
              <div className="min-w-0">
                <p className="font-headline text-label-md uppercase text-coral-text">{label(OPPORTUNITY_CATEGORIES, o.category, lang)}</p>
                <p className="font-headline text-title-md">{pick(o, "title", lang)}</p>
                <p className="text-body-md text-on-surface-subtle">
                  {o.org_name} · {t.common.deadline}: {formatDate(o.deadline, lang)}
                  {o.submitter_email && <> · <span dir="ltr">{o.submitter_email}</span></>}
                </p>
                <p className="text-label-md text-on-surface-subtle">{label(CITIES, o.city, lang)}{o.stage in STAGES ? <> · {label(STAGES, o.stage, lang)}</> : null}</p>
                {o.apply_mode === "native" ? <span className="text-label-md text-on-surface-subtle">{t.apply.native}</span> : <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className="text-label-md text-deep-teal underline" dir="ltr">{o.apply_url}</a>}
                {/* Moderators read what they publish: the full text in both languages. */}
                <details className="mt-sm" open={o.status === "pending"}>
                  <summary className="cursor-pointer text-label-lg text-on-surface-muted">{t.opportunities.description}</summary>
                  <p className="mt-xs whitespace-pre-line text-body-md text-on-surface-muted" dir="ltr">{o.description_en}</p>
                  {o.description_ar && <p className="mt-sm whitespace-pre-line text-body-md text-on-surface-muted" dir="rtl">{o.description_ar}</p>}
                </details>
                {o.review_note && o.status !== "published" && <p className="mt-xs text-label-md text-on-surface-muted">{t.opportunities.reason}: {o.review_note}</p>}
              </div>
              <div className="flex flex-wrap items-end gap-sm border-t border-outline pt-sm">
                <span className={`rounded-full px-md py-xs font-headline text-label-md ${statusStyle[o.status] ?? ""}`}>{statusLabel(o.status, lang)}</span>
                <form action={moderateOpportunityAction} className="flex flex-1 flex-wrap items-end gap-xs">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={o.id} />
                  {o.status === "pending" && (
                    <label className="flex min-w-[14rem] flex-1 flex-col gap-1 text-label-md text-on-surface-subtle">
                      {t.admin.rejectReason}
                      <input name="note" maxLength={500} className="field py-xs" />
                    </label>
                  )}
                  {o.status !== "published" && <button name="status" value="published" className="btn-teal py-xs">{t.common.publish}</button>}
                  {o.status === "pending" && <button name="status" value="rejected" className="btn-ghost py-xs">{t.common.reject}</button>}
                  {o.status === "published" && <button name="status" value="archived" className="btn-ghost py-xs">{t.common.archive}</button>}
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      {apps && (
        <section className="flex flex-col gap-base">
          <h2 className="font-headline text-headline-md">{t.apply.applications}</h2>
          <ApplicationsList rows={apps} lang={lang} backTo={`/${lang}/admin/opportunities`} />
        </section>
      )}
    </div>
  );
}
