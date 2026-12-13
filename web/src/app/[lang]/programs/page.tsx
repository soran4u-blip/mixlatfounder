import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCohorts, listMediaItems, listMentors } from "@/lib/data";
import { db } from "@/lib/db";
import { first, formMessage } from "@/lib/form-messages";
import { Notice, PageHeader } from "@/components/ui";
import {
  ProgramsHub,
  type CohortAppView,
  type MentorshipRequestView,
  type OwnedStartupOption,
  type SubTab,
} from "@/components/programs-hub";

export async function generateMetadata({ params }: PageProps<"/[lang]/programs">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).programs.title } : {};
}

export default async function ProgramsPage({ params, searchParams }: PageProps<"/[lang]/programs">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const sp = await searchParams;
  const user = await getCurrentUser();

  const mentors = listMentors(false);
  const mediaItems = listMediaItems(false);
  const cohorts = listCohorts(false);

  const openMentorIds = user
    ? (db()
        .prepare("SELECT mentor_id FROM mentorship_requests WHERE user_id = ? AND status IN ('open', 'scheduled')")
        .all(user.id) as { mentor_id: string }[]).map((r) => r.mentor_id)
    : [];

  // node:sqlite returns rows with a null prototype; React only passes plain objects to client components,
  // so rows handed to <ProgramsHub> are copied into plain objects.
  const myRequests = user
    ? (db()
        .prepare(
          `SELECT mr.id, mr.mentor_id, m.name_en AS mentor_name_en, m.name_ar AS mentor_name_ar,
                  mr.startup_name, mr.topic, mr.status, mr.scheduled_at, mr.meeting_url, mr.mentor_note, mr.created_at
           FROM mentorship_requests mr
           JOIN mentors m ON m.id = mr.mentor_id
           WHERE mr.user_id = ?
           ORDER BY mr.created_at DESC LIMIT 20`
        )
        .all(user.id) as MentorshipRequestView[]).map((r) => ({ ...r }))
    : [];

  const myCohortApps = user
    ? (db()
        .prepare("SELECT cohort_id, status, startup_name, note, created_at FROM cohort_applications WHERE user_id = ?")
        .all(user.id) as CohortAppView[]).map((r) => ({ ...r }))
    : [];

  const ownedStartups = user
    ? (db()
        .prepare(`SELECT id, name_en, name_ar, city, stage FROM startups
                   WHERE id IN (SELECT id FROM startups WHERE owner_id = ? UNION SELECT startup_id FROM startup_members WHERE user_id = ? AND role = 'manager')
                   ORDER BY created_at DESC`)
        .all(user.id, user.id) as OwnedStartupOption[]).map((r) => ({ ...r }))
    : [];

  const readinessByStartup: Record<number, string[]> = {};
  for (const s of ownedStartups) {
    readinessByStartup[s.id] = (
      db().prepare("SELECT item_id FROM startup_readiness WHERE startup_id = ?").all(s.id) as { item_id: string }[]
    ).map((r) => r.item_id);
  }

  const rawTab = first(sp.tab);
  const initialTab: SubTab =
    rawTab === "media" || rawTab === "cohorts" || rawTab === "ventures" ? rawTab : "mentors";
  const initialStartupId = Number(first(sp.startup) ?? 0) || undefined;
  const error = formMessage(first(sp.error), lang);

  return (
    <div className="container-page">
      <PageHeader title={t.programs.title} intro={t.programs.intro}>
        <Link href={`/${lang}/programs/become-a-mentor`} className="btn-ghost">{t.mentorForm.cta}</Link>
      </PageHeader>
      {(first(sp.requested) || first(sp.cohort_applied) || first(sp.saved) || error) && (
        <div className="mb-lg">
          {error ? (
            <Notice kind="error">{error}</Notice>
          ) : first(sp.requested) ? (
            <Notice kind="success">{t.programs.mentorshipRequested}</Notice>
          ) : first(sp.cohort_applied) ? (
            <Notice kind="success">{t.programs.cohortApplied}</Notice>
          ) : (
            <Notice kind="success">{t.account.saved}</Notice>
          )}
        </div>
      )}
      <ProgramsHub
        lang={lang}
        user={user ? { name: user.name, email: user.email } : null}
        mentors={mentors}
        mediaItems={mediaItems}
        cohorts={cohorts}
        openMentorIds={openMentorIds}
        myRequests={myRequests}
        myCohortApps={myCohortApps}
        ownedStartups={ownedStartups}
        readinessByStartup={readinessByStartup}
        initialTab={initialTab}
        initialStartupId={initialStartupId}
      />
    </div>
  );
}
