import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { pageContent } from "@/lib/legal-docs";
import { Notice, PageHeader } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/legal/[doc]">): Promise<Metadata> {
  const { lang, doc } = await params;
  const p = isLocale(lang) ? pageContent(doc, lang) : undefined;
  return p ? { title: p.title } : {};
}

export default async function LegalPage({ params }: PageProps<"/[lang]/legal/[doc]">) {
  const { lang, doc } = await params;
  if (!isLocale(lang)) notFound();
  const d = pageContent(doc, lang);
  if (!d) notFound();
  return (
    <div className="container-page max-w-[48rem]">
      <PageHeader title={d.title} />
      {d.draftNote && <Notice kind="warning">{d.draftNote}</Notice>}
      <div className="card mt-lg flex flex-col gap-lg">
        {d.sections.map(([h, paras], i) => (
          <section key={`${i}-${h}`}>
            {h && <h2 className="font-headline text-title-lg text-deep-teal">{h}</h2>}
            {paras.map((p, j) => <p key={j} className="mt-xs whitespace-pre-line text-body-lg text-on-surface-muted">{p}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
