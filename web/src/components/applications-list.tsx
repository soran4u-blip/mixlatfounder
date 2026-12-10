import { formatDate, getDictionary, type Locale } from "@/lib/i18n";
import { applicationStatusAction } from "@/lib/actions";
import { EmptyState } from "@/components/ui";

export type AppRow = {
  id: number; opportunity: string; name: string; email: string; phone: string | null; link: string | null;
  message: string; status: string; created_at: string;
};

const STATUSES = { new: { en: "New", ar: "جديد" }, reviewed: { en: "Reviewed", ar: "تمت المراجعة" }, shortlisted: { en: "Shortlisted", ar: "في القائمة المختصرة" }, declined: { en: "Declined", ar: "مرفوض" } };

/** Applications to native-apply opportunities, for the poster (account page) and admins. */
export function ApplicationsList({ rows, lang, backTo }: { rows: AppRow[]; lang: Locale; backTo: string }) {
  const t = getDictionary(lang);
  if (!rows.length) return <EmptyState>{t.apply.noApps}</EmptyState>;
  return (
    <ul className="flex flex-col gap-sm">
      {rows.map((a) => (
        <li key={a.id} className="rounded-md border border-outline p-md">
          <details>
            <summary className="flex cursor-pointer flex-wrap items-center gap-sm">
              <span className="flex-1 font-headline text-label-lg">{a.name} — {a.opportunity}</span>
              <span className="chip">{STATUSES[a.status as keyof typeof STATUSES]?.[lang] ?? a.status}</span>
              <span className="text-label-md text-on-surface-subtle">{formatDate(a.created_at, lang)}</span>
            </summary>
            <div className="mt-sm flex flex-col gap-xs text-body-md">
              <p dir="ltr" className="text-on-surface-muted">{a.email}{a.phone ? ` · ${a.phone}` : ""}</p>
              {a.link && <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="underline" dir="ltr">{a.link}</a>}
              <p className="whitespace-pre-line">{a.message}</p>
              <form action={applicationStatusAction} className="mt-xs flex flex-wrap gap-xs">
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="back" value={backTo} />
                {Object.entries(STATUSES).filter(([k]) => k !== a.status).map(([k, v]) => (
                  <button key={k} name="status" value={k} className="btn-ghost min-h-9 px-base">{v[lang]}</button>
                ))}
              </form>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
