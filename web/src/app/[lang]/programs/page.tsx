import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { PageHeader } from "@/components/ui";
import { ProgramsHub } from "@/components/programs-hub";

export async function generateMetadata({ params }: PageProps<"/[lang]/programs">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).programs.title } : {};
}

export default async function ProgramsPage({ params }: PageProps<"/[lang]/programs">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);

  return (
    <div className="container-page">
      <PageHeader title={t.programs.title} intro={t.programs.intro} />
      <ProgramsHub lang={lang} />
    </div>
  );
}
