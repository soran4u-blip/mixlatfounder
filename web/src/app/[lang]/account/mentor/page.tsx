import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarClock, CheckCircle2, GraduationCap, Link2 } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { hasRole, requireUser } from "@/lib/auth";
import { mentorRespondAction, updateMyMentorAction } from "@/lib/actions";
import { MentorFields } from "@/components/mentor-fields";
import { CITIES, MENTOR_EXPERTISE, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice, PageHeader } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type MentorProfileRow = {
  id: string;
  user_id: number | null;
  name_en: string;
  name_ar: string | null;
  role_en: string;
  role_ar: string | null;
  expertise: string;
  city: string;
  availability_en: string;
  availability_ar: string | null;
  bio_en: string;
  bio_ar: string | null;
  status: string;
};

type MentorReqRow = {
  id: number;
  mentor_id: string;
  mentor_name_en: string;
  mentor_name_ar: string | null;
  founder_name: string;
  founder_email: string;
  startup_name: string | null;
  topic: string;
  status: string;
  scheduled_at: string | null;
  meeting_url: string | null;
  mentor_note: string | null;
  created_at: string;
};

export default async function MentorWorkspacePage({ params, searchParams }: PageProps<"/[lang]/account/mentor">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const isAdmin = hasRole(user, "admin");
  const profiles = db().prepare(
    isAdmin
      ? "SELECT * FROM mentors ORDER BY user_id = ? DESC, name_en ASC"
      : "SELECT * FROM mentors WHERE user_id = ? ORDER BY name_en ASC"
  ).all(user.id) as MentorProfileRow[];

  if (!isAdmin && !hasRole(user, "mentor") && profiles.length === 0) notFound();

  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);

  const requests = db().prepare(
    isAdmin
      ? `SELECT mr.*, m.name_en AS mentor_name_en, m.name_ar AS mentor_name_ar, u.name AS founder_name, u.email AS founder_email
         FROM mentorship_requests mr
         JOIN mentors m ON m.id = mr.mentor_id
         JOIN users u ON u.id = mr.user_id
         ORDER BY CASE mr.status WHEN 'open' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, mr.created_at DESC LIMIT 80`
      : `SELECT mr.*, m.name_en AS mentor_name_en, m.name_ar AS mentor_name_ar, u.name AS founder_name, u.email AS founder_email
         FROM mentorship_requests mr
         JOIN mentors m ON m.id = mr.mentor_id
         JOIN users u ON u.id = mr.user_id
         WHERE m.user_id = ?
         ORDER BY CASE mr.status WHEN 'open' THEN 0 WHEN 'scheduled' THEN 1 ELSE 2 END, mr.created_at DESC LIMIT 80`
  ).all(...(isAdmin ? [] : [user.id])) as MentorReqRow[];

  return (
    <div className="container-page py-xl">
      <PageHeader title={t.mentorWorkspace.title} intro={t.mentorWorkspace.intro}>
        <Link href={`/${lang}/account`} className="btn-ghost">{t.mentorWorkspace.openAccount}</Link>
      </PageHeader>
      {first(sp.saved) && <div className="mb-base"><Notice kind="success">{t.account.saved}</Notice></div>}
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}

      {profiles.length > 0 && (
        <section className="mb-xl">
          <h2 className="mb-base flex items-center gap-sm font-headline text-title-lg">
            <GraduationCap className="size-5 text-coral-text" aria-hidden /> {t.mentorWorkspace.profiles}
          </h2>
          <div className="grid gap-base md:grid-cols-2">
            {profiles.map((m) => (
              <div key={m.id} id={`profile-${m.id}`} className="card scroll-mt-24">
                <div className="flex items-start justify-between gap-sm">
                  <div>
                    <h3 className="font-headline text-title-md">{pick(m, "name", lang)}</h3>
                    <p className="text-body-md text-on-surface-muted">{pick(m, "role", lang)}</p>
                  </div>
                  <span className="chip">{label(MENTOR_EXPERTISE, m.expertise, lang)}</span>
                </div>
                <p className="mt-sm text-label-md text-on-surface-subtle">
                  {label(CITIES, m.city, lang)} · {pick(m, "availability", lang)}
                  {m.status !== "vetted" && <> · <span className="chip">{statusLabel(m.status === "archived" ? "archived" : "pending", lang)}</span></>}
                </p>
                {(m.user_id === user.id || isAdmin) && (
                  <details className="mt-sm">
                    <summary className="cursor-pointer text-label-lg text-deep-teal">{t.mentorForm.editProfile}</summary>
                    <form action={updateMyMentorAction} className="mt-sm grid gap-sm sm:grid-cols-2">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={m.id} />
                      <MentorFields lang={lang} idp={`p-${m.id}`} v={m} />
                      <div className="sm:col-span-2"><button className="btn-primary">{t.common.save}</button></div>
                    </form>
                  </details>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-base font-headline text-headline-md">{t.mentorWorkspace.requests}</h2>
        {requests.length === 0 ? (
          <EmptyState>{t.mentorWorkspace.empty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-base">
            {requests.map((r) => {
              const statusText = t.programs.mentorStatuses[r.status] ?? r.status;
              return (
                <li key={r.id} className="card flex flex-col gap-base">
                  <div className="flex flex-wrap items-start justify-between gap-sm">
                    <div>
                      <p className="font-headline text-title-md">
                        {r.founder_name} <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{r.founder_email}&gt;</span>
                      </p>
                      <p className="mt-xs text-label-md text-on-surface-subtle">
                        {r.startup_name ? `${r.startup_name} · ` : ""}
                        {(lang === "ar" ? r.mentor_name_ar : null) ?? r.mentor_name_en} · {formatDate(r.created_at, lang)}
                      </p>
                    </div>
                    <span className="chip">{statusText}</span>
                  </div>

                  <p className="whitespace-pre-line rounded-lg bg-surface-subtle p-md text-body-md text-on-surface">
                    {r.topic}
                  </p>

                  {(r.scheduled_at || r.meeting_url || r.mentor_note) && (
                    <div className="flex flex-wrap items-center gap-base rounded-lg border border-outline p-sm text-body-md">
                      {r.scheduled_at && (
                        <span className="flex items-center gap-xs text-deep-teal">
                          <CalendarClock className="size-4" aria-hidden /> {r.scheduled_at}
                        </span>
                      )}
                      {r.meeting_url && (
                        <a href={r.meeting_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-xs underline" dir="ltr">
                          <Link2 className="size-4" aria-hidden /> {r.meeting_url}
                        </a>
                      )}
                      {r.mentor_note && <span className="text-on-surface-muted">{r.mentor_note}</span>}
                    </div>
                  )}

                  {(r.status === "open" || r.status === "scheduled") && (
                    <form action={mentorRespondAction} className="grid gap-sm border-t border-outline pt-base sm:grid-cols-2">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={r.id} />
                      <div>
                        <label htmlFor={`sched-${r.id}`} className="label">{t.mentorWorkspace.scheduledAt}</label>
                        <input
                          id={`sched-${r.id}`}
                          name="scheduled_at"
                          defaultValue={r.scheduled_at ?? ""}
                          placeholder="2027-02-10 18:00 (Baghdad)"
                          className="field"
                          dir="ltr"
                        />
                      </div>
                      <div>
                        <label htmlFor={`meet-${r.id}`} className="label">{t.mentorWorkspace.meetingUrl}</label>
                        <input
                          id={`meet-${r.id}`}
                          name="meeting_url"
                          type="url"
                          defaultValue={r.meeting_url ?? ""}
                          placeholder="https://meet.google.com/..."
                          className="field"
                          dir="ltr"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor={`note-${r.id}`} className="label">{t.mentorWorkspace.note}</label>
                        <input
                          id={`note-${r.id}`}
                          name="mentor_note"
                          defaultValue={r.mentor_note ?? ""}
                          className="field"
                          maxLength={800}
                        />
                      </div>
                      <div className="flex flex-wrap gap-sm sm:col-span-2">
                        <button name="decision" value="scheduled" className="btn-primary">{t.mentorWorkspace.scheduleBtn}</button>
                        <button name="decision" value="completed" className="btn-teal">
                          <CheckCircle2 className="size-4" aria-hidden /> {t.mentorWorkspace.completeBtn}
                        </button>
                        <button name="decision" value="declined" className="btn border border-error text-error">{t.mentorWorkspace.declineBtn}</button>
                      </div>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
