import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { contactStatusAction, mentorshipStatusAction, partnerIntroStatusAction, proposePartnerIntroAction, updateInquiryAction } from "@/lib/actions";
import { CONTACT_TOPICS, INQUIRY_KINDS, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { listMentors } from "@/lib/data";
import { EmptyState, Notice } from "@/components/ui";

type Inquiry = { id: number; org_name: string; contact_name: string; email: string; phone: string | null; kind: string; message: string; status: string; created_at: string };

const STATUSES = {
  new: { en: "New", ar: "جديد" }, in_review: { en: "In review", ar: "قيد المراجعة" },
  introduced: { en: "Introduced", ar: "تم التعارف" }, closed: { en: "Closed", ar: "مغلق" },
} as const;

type Intro = { id: number; inquiry_id: number; startup: string; slug: string; note: string | null; status: string; created_at: string };

export default async function AdminInquiries({ params, searchParams }: PageProps<"/[lang]/admin/inquiries">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const rows = db().prepare("SELECT * FROM partner_inquiries ORDER BY status = 'closed', created_at DESC").all() as Inquiry[];
  const intros = db()
    .prepare("SELECT pi.id, pi.inquiry_id, s.name_en AS startup, s.slug, pi.note, pi.status, pi.created_at FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id ORDER BY pi.created_at")
    .all() as Intro[];
  const startups = db()
    .prepare("SELECT id, name_en, verification FROM startups WHERE owner_id IS NOT NULL ORDER BY verification = 'verified' DESC, name_en")
    .all() as { id: number; name_en: string; verification: string }[];
  const p = t.pintro;
  const introLabel: Record<string, string> = { proposed: p.proposed, accepted: p.accepted, declined: p.declined, introduced: p.introduced, closed: p.closed };
  const messages = db()
    .prepare("SELECT id, name, email, topic, message, status, created_at FROM contact_messages ORDER BY status = 'closed', created_at DESC LIMIT 100")
    .all() as { id: number; name: string; email: string; topic: string; message: string; status: string; created_at: string }[];
  const mentorship = db()
    .prepare(
      `SELECT m.id, m.mentor_id, m.startup_name, m.topic, m.status, m.created_at, u.name, u.email
       FROM mentorship_requests m JOIN users u ON u.id = m.user_id
       ORDER BY m.status = 'closed', m.created_at DESC LIMIT 100`,
    )
    .all() as { id: number; mentor_id: string; startup_name: string | null; topic: string; status: string; created_at: string; name: string; email: string }[];
  const allMentors = listMentors(true);
  const mentorName = (id: string) => {
    const m = allMentors.find((x) => x.id === id);
    return m ? (lang === "ar" ? m.nameAr : m.nameEn) : id;
  };
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.inquiries}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {formMessage(first(sp.error), lang) && <Notice kind="error">{formMessage(first(sp.error), lang)}</Notice>}
      {first(sp.intro) && <Notice kind="success">{p.sentNotice}</Notice>}
      {rows.length === 0 ? <EmptyState>{t.admin.queueEmpty}</EmptyState> : (
        <ul className="flex flex-col gap-base">
          {rows.map((q) => (
            <li key={q.id} className="card flex flex-col gap-sm">
              <div className="flex flex-wrap items-start justify-between gap-sm">
                <div>
                  <p className="font-headline text-title-md">{q.org_name}</p>
                  <p className="text-body-md text-on-surface-subtle">
                    {label(INQUIRY_KINDS, q.kind, lang)} · {q.contact_name} · <span dir="ltr">{q.email}</span>
                    {q.phone && <> · <span dir="ltr">{q.phone}</span></>} · {formatDate(q.created_at, lang)}
                  </p>
                </div>
                <form action={updateInquiryAction} className="flex gap-xs">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={q.id} />
                  <select name="status" defaultValue={q.status} className="field py-xs" aria-label={t.common.status}>
                    {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                  </select>
                  <button className="btn-teal py-xs">{t.common.save}</button>
                </form>
              </div>
              <p className="whitespace-pre-line text-body-md text-on-surface-muted">{q.message}</p>
              <div className="mt-sm border-t border-outline pt-sm">
                <h3 className="font-headline text-label-lg">{p.title}</h3>
                {intros.filter((i) => i.inquiry_id === q.id).length > 0 && (
                  <ul className="mt-xs flex flex-col gap-xs">
                    {intros.filter((i) => i.inquiry_id === q.id).map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center gap-sm text-body-md">
                        <a href={`/${lang}/startups/${i.slug}`} className="font-headline underline">{i.startup}</a>
                        <span className="chip">{introLabel[i.status] ?? i.status}</span>
                        {(i.status === "accepted" || i.status === "introduced") && (
                          <form action={partnerIntroStatusAction}>
                            <input type="hidden" name="lang" value={lang} />
                            <input type="hidden" name="id" value={i.id} />
                            <input type="hidden" name="status" value={i.status === "accepted" ? "introduced" : "closed"} />
                            <button className="btn-ghost min-h-9 px-base">{i.status === "accepted" ? p.markIntroduced : p.markClosed}</button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <details className="mt-sm">
                  <summary className="cursor-pointer font-headline text-label-lg text-deep-teal underline">{p.propose}</summary>
                  <form action={proposePartnerIntroAction} className="mt-sm grid gap-sm sm:grid-cols-2">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="inquiry_id" value={q.id} />
                    <div>
                      <label htmlFor={`st-${q.id}`} className="label">{p.startup}</label>
                      <select id={`st-${q.id}`} name="startup_id" required className="field">
                        {startups.map((s) => <option key={s.id} value={s.id}>{s.name_en}{s.verification === "verified" ? " ✓" : ""}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor={`note-${q.id}`} className="label">{p.note}</label>
                      <input id={`note-${q.id}`} name="note" className="field" maxLength={1000} />
                    </div>
                    <div className="sm:col-span-2"><button className="btn-primary">{p.proposeBtn}</button></div>
                  </form>
                </details>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-xl font-headline text-headline-md">{t.admin.mentorship}</h2>
      {mentorship.length === 0 ? (
        <EmptyState>{t.admin.noMentorship}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-base">
          {mentorship.map((m) => (
            <li key={m.id} className={`card flex flex-col gap-sm ${["open", "scheduled"].includes(m.status) ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center gap-sm">
                <p className="flex-1 font-headline text-title-md">
                  {m.name} <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{m.email}&gt;</span>
                </p>
                <span className="chip">{mentorName(m.mentor_id)}</span>
                <span className="text-label-md text-on-surface-subtle">{formatDate(m.created_at, lang)}</span>
                <span className="chip">{getDictionary(lang).programs.mentorStatuses[m.status] ?? m.status}</span>
                {/* Only live requests can be closed, and only admin-closed ones reopened. */}
                {["open", "scheduled", "closed"].includes(m.status) && (
                  <form action={mentorshipStatusAction}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="status" value={m.status === "closed" ? "open" : "closed"} />
                    <button className="btn-ghost min-h-9 px-base">{m.status === "closed" ? t.analytics.reopen : t.analytics.done}</button>
                  </form>
                )}
              </div>
              {m.startup_name && <p className="text-label-md text-on-surface-subtle">{m.startup_name}</p>}
              <p className="whitespace-pre-line text-body-md text-on-surface-muted">{m.topic}</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-xl font-headline text-headline-md">{t.analytics.contact}</h2>
      {messages.length === 0 ? (
        <EmptyState>{t.analytics.noContact}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-base">
          {messages.map((m) => (
            <li key={m.id} className={`card flex flex-col gap-sm ${["open", "scheduled"].includes(m.status) ? "" : "opacity-60"}`}>
              <div className="flex flex-wrap items-center gap-sm">
                <p className="flex-1 font-headline text-title-md">{m.name} <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{m.email}&gt;</span></p>
                <span className="chip">{label(CONTACT_TOPICS, m.topic, lang)}</span>
                <span className="text-label-md text-on-surface-subtle">{formatDate(m.created_at, lang)}</span>
                <form action={contactStatusAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={m.id} />
                  <input type="hidden" name="status" value={m.status === "closed" ? "new" : "closed"} />
                  <button className="btn-ghost min-h-9 px-base">{m.status === "closed" ? t.analytics.reopen : t.analytics.done}</button>
                </form>
              </div>
              <p className="whitespace-pre-line text-body-md text-on-surface-muted">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
