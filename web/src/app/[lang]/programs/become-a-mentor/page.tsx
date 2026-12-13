import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getDictionary, isLocale, statusLabel } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { applyMentorAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, PageHeader, RequiredNote } from "@/components/ui";
import { Field, TextArea } from "@/components/form-bits";
import { MentorFields } from "@/components/mentor-fields";

export async function generateMetadata({ params }: PageProps<"/[lang]/programs/become-a-mentor">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).mentorForm.title } : {};
}

/** Experienced people apply to mentor founders; the team vets each application before the profile is listed. */
export default async function BecomeMentorPage({ params, searchParams }: PageProps<"/[lang]/programs/become-a-mentor">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const mine = user
    ? (db().prepare("SELECT id, status, review_note FROM mentors WHERE user_id = ?").get(user.id) as { id: string; status: string; review_note: string | null } | undefined)
    : undefined;
  const error = formMessage(first(sp.error), lang);
  const draft = error ? await takeDraft(`/${lang}/programs/become-a-mentor`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  return (
    <div className="container-page max-w-[48rem]">
      <PageHeader title={t.mentorForm.title} intro={t.mentorForm.intro} />
      {first(sp.sent) && <div className="mb-base"><Notice kind="success">{t.mentorForm.sent}</Notice></div>}
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      {!user ? (
        <div className="card flex flex-col gap-sm">
          <p className="text-body-md text-on-surface-muted">{t.mentorForm.signIn}</p>
          <Link href={`/${lang}/login?next=${encodeURIComponent(`/${lang}/programs/become-a-mentor`)}`} className="btn-primary self-start">{t.nav.signIn}</Link>
        </div>
      ) : mine ? (
        <div className="card flex flex-col gap-sm">
          <p className="text-body-md">{t.mentorForm.status}: <span className="chip">{statusLabel(mine.status === "archived" ? "declined" : mine.status, lang)}</span></p>
          {mine.review_note && <p className="text-body-md text-on-surface-muted">{mine.review_note}</p>}
          <Link href={`/${lang}/account/mentor`} className="btn-ghost self-start">{t.mentorWorkspace.title}</Link>
        </div>
      ) : (
        <form key={draft?.token} action={applyMentorAction} className="card grid gap-base sm:grid-cols-2">
          <input type="hidden" name="lang" value={lang} />
          <div className="sm:col-span-2"><RequiredNote lang={lang} /></div>
          {!user.email_verified_at && <div className="sm:col-span-2"><Notice kind="warning">{formMessage("unverified", lang)}</Notice></div>}
          <p className="text-body-md text-on-surface-muted sm:col-span-2">{t.mentorForm.nameNote} <strong>{user.name}</strong></p>
          <Field label={t.mentorForm.nameAr} name="name_ar" defaultValue={d.name_ar} dir="rtl" />
          <div />
          <MentorFields lang={lang} v={d} idp="apply" />
          <div className="sm:col-span-2">
            <TextArea label={t.mentorForm.evidence} name="evidence" defaultValue={d.evidence} required rows={3} />
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">{t.common.submit}</button></div>
        </form>
      )}
    </div>
  );
}
