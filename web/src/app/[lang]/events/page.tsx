import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { pastEvents, upcomingEvents } from "@/lib/data";
import { EmptyState, EventCard, PageHeader } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/events">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).events.title } : {};
}

export default async function EventsPage({ params }: PageProps<"/[lang]/events">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const upcoming = upcomingEvents();
  const past = pastEvents();
  return (
    <div className="container-page">
      <PageHeader title={t.events.title} intro={t.events.intro} />
      <h2 className="section-title mb-base">{t.events.upcoming}</h2>
      {upcoming.length ? (
        <div className="grid gap-base md:grid-cols-2">{upcoming.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
      ) : (
        <EmptyState>{t.common.noResults}</EmptyState>
      )}
      {past.length > 0 && (
        <>
          <h2 className="section-title mb-base mt-2xl">{t.events.past}</h2>
          <div className="grid gap-base opacity-80 md:grid-cols-2">{past.map((e) => <EventCard key={e.id} e={e} lang={lang} />)}</div>
        </>
      )}
    </div>
  );
}
