import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { first, formMessage } from "@/lib/form-messages";
import { Notice, PageHeader } from "@/components/ui";
import { ProgramsHub } from "@/components/programs-hub";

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
  const openMentorIds = user
    ? (db()
        .prepare("SELECT mentor_id FROM mentorship_requests WHERE user_id = ? AND status = 'open'")
        .all(user.id) as { mentor_id: string }[]).map((r) => r.mentor_id)
    : [];
  const error = formMessage(first(sp.error), lang);

  return (
    <div className="container-page">
      <PageHeader title={t.programs.title} intro={t.programs.intro} />
      {(first(sp.requested) || error) && (
        <div className="mb-lg">
          {error ? <Notice kind="error">{error}</Notice> : <Notice kind="success">{t.programs.mentorshipRequested}</Notice>}
        </div>
      )}
      <ProgramsHub
        lang={lang}
        user={user ? { name: user.name, email: user.email } : null}
        openMentorIds={openMentorIds}
      />
    </div>
  );
}
