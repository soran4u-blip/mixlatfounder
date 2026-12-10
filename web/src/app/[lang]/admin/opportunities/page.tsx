import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { hasRole, requireRole } from "@/lib/auth";
import { ApplicationsList, type AppRow } from "@/components/applications-list";
import { moderateOpportunityAction } from "@/lib/actions";
import type { Opportunity } from "@/lib/data";
import { OPPORTUNITY_CATEGORIES, label } from "@/lib/taxonomy";
import { first } from "@/lib/form-messages";
import { EmptyState, Notice } from "@/components/ui";

export default async function AdminOpportunities({ params, searchParams }: PageProps<"/[lang]/admin/opportunities">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const rows = db()
    .prepare("SELECT * FROM opportunities ORDER BY status = 'pending' DESC, created_at DESC LIMIT 200")
    .all() as (Opportunity & { submitter_email: string | null })[];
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
      {rows.length === 0 ? <EmptyState>{t.admin.queueEmpty}</EmptyState> : (
        <ul className="flex flex-col gap-base">
          {rows.map((o) => (
            <li key={o.id} className="card flex flex-col gap-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-headline text-label-md uppercase text-coral-text">{label(OPPORTUNITY_CATEGORIES, o.category, lang)}</p>
                <p className="font-headline text-title-md">{pick(o, "title", lang)}</p>
                <p className="text-body-md text-on-surface-subtle">
                  {o.org_name} · {t.common.deadline}: {formatDate(o.deadline, lang)}
                  {o.submitter_email && <> · <span dir="ltr">{o.submitter_email}</span></>}
                </p>
                {o.apply_mode === "native" ? <span className="text-label-md text-on-surface-subtle">{t.apply.native}</span> : <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className="text-label-md text-deep-teal underline" dir="ltr">{o.apply_url}</a>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-sm">
                <span className={`rounded-full px-md py-xs font-headline text-label-md ${statusStyle[o.status] ?? ""}`}>{o.status}</span>
                <form action={moderateOpportunityAction} className="flex gap-xs">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={o.id} />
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
