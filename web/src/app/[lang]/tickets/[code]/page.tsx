import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CalendarDays, MapPin } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { CITIES, label } from "@/lib/taxonomy";
import { getCurrentUser } from "@/lib/auth";
import { OfflineTicket } from "@/components/offline-ticket";

export const metadata: Metadata = { robots: { index: false } };

type TicketRow = {
  ticket_code: string; name: string; checked_in_at: string | null; slug: string; title_en: string; title_ar: string | null; status: string;
  starts_at: string; venue: string; city: string;
};

/** Ticket page. The unguessable code in the URL is the credential, like a paper ticket. */
export default async function TicketPage({ params }: PageProps<"/[lang]/tickets/[code]">) {
  const { lang, code } = await params;
  if (!isLocale(lang) || !/^[A-F0-9]{12}$/.test(code)) notFound();
  const row = db()
    .prepare(
      `SELECT r.ticket_code, r.name, r.checked_in_at, e.slug, e.title_en, e.title_ar, e.starts_at, e.venue, e.city, e.status
       FROM event_registrations r JOIN events e ON e.id = r.event_id WHERE r.ticket_code = ?`,
    )
    .get(code) as TicketRow | undefined;
  if (!row) notFound();
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const svg = await QRCode.toString(`MIXLAT-TICKET:${row.ticket_code}`, {
    type: "svg", margin: 1, color: { dark: "#0D3B43", light: "#FFFFFF" },
  });

  return (
    <div className="container-page flex justify-center pt-2xl">
      <article className="w-full max-w-[26rem] overflow-hidden rounded-xl border border-outline bg-surface">
        <div className="bg-panel p-lg text-on-surface">
          <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">{t.events.ticket}</p>
          <h1 className="mt-xs font-headline text-title-lg">{pick(row, "title", lang)}</h1>
          <p className="mt-sm flex items-center gap-xs text-body-md text-on-surface-muted">
            <CalendarDays className="size-4" aria-hidden /> {formatDate(row.starts_at, lang, { dateStyle: "full", timeStyle: "short" })}
          </p>
          <p className="flex items-center gap-xs text-body-md text-on-surface-muted">
            <MapPin className="size-4" aria-hidden /> {row.venue}, {label(CITIES, row.city, lang)}
          </p>
        </div>
        <div className="flex flex-col items-center gap-base border-t-2 border-dashed border-outline p-lg">
          <div className="w-56" role="img" aria-label={`QR ${row.ticket_code}`} dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="font-mono text-title-lg tracking-widest text-deep-teal" dir="ltr">{row.ticket_code}</p>
          <p className="font-headline text-title-md">{row.name}</p>
          {row.status === "cancelled" ? (
            <p className="rounded-full bg-error-tint px-md py-xs font-headline text-label-md text-error">{t.eventEdit.cancelledPublic}</p>
          ) : row.checked_in_at ? (
            <p className="rounded-full bg-success-tint px-md py-xs font-headline text-label-md text-success">✓ {getDictionary(lang).admin.checkedIn}</p>
          ) : (
            <p className="text-center text-body-md text-on-surface-subtle">{t.events.ticketNote}</p>
          )}
          <OfflineTicket lang={lang} ticket={{ code: row.ticket_code, title: pick(row, "title", lang), when: formatDate(row.starts_at, lang, { dateStyle: "full", timeStyle: "short" }), venue: `${row.venue}, ${label(CITIES, row.city, lang)}`, name: row.name, svg }} />
          <Link href={`/${lang}/events/${row.slug}`} className="btn-ghost">{t.common.back}</Link>
          {/* Delayed account creation: offer an account only after the guest has their ticket (Baymard). */}
          {!user && (
            <p className="rounded-md bg-teal-tint p-md text-center text-body-md text-deep-teal">
              {t.events.keepTickets}{" "}
              <Link href={`/${lang}/register`} className="font-headline underline">{t.nav.join}</Link>
            </p>
          )}
        </div>
      </article>
    </div>
  );
}
