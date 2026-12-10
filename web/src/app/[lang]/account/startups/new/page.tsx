import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { requireUser } from "@/lib/auth";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, PageHeader } from "@/components/ui";
import { StartupForm } from "@/components/startup-form";

export const metadata: Metadata = { robots: { index: false } };

export default async function NewStartupPage({ params, searchParams }: PageProps<"/[lang]/account/startups/new">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireUser(lang);
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/account/startups/new`) : null;
  return (
    <div className="container-page max-w-[64rem]">
      <PageHeader title={t.startupForm.title} intro={t.home.founderBody} />
      {error && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      <StartupForm lang={lang} draft={draft} />
    </div>
  );
}
