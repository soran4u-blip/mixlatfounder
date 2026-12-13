import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, statusLabel } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { mailConfigured } from "@/lib/mail";
import { EmptyState, Notice } from "@/components/ui";

type Mail = { id: number; to_email: string; subject: string; body: string | null; kind: string; status: string; channel?: string; error: string | null; created_at: string };

/** Admin-only view of outgoing email. In local dev (no provider) it shows full bodies so flows can be tested. */
export default async function OutboxPage({ params }: PageProps<"/[lang]/admin/outbox">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin");
  const t = getDictionary(lang).mail;
  const rows = db().prepare("SELECT * FROM outbox ORDER BY id DESC LIMIT 100").all() as Mail[];
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg">{t.outbox}</h1>
      <Notice kind={mailConfigured() ? "success" : "info"}>{mailConfigured() ? t.outboxLive : t.outboxDev}</Notice>
      {rows.length === 0 ? (
        <EmptyState>{t.noMail}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-base">
          {rows.map((m) => (
            <li key={m.id} className="card">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-sm">
                  <span className="flex-1 font-headline text-title-md">{m.subject}</span>
                  <span className="chip">{m.channel ?? "email"}</span>
                  <span className="chip">{m.kind}</span>
                  <span className={`chip ${m.status === "failed" ? "text-error" : ""}`}>{statusLabel(m.status, lang)}</span>
                  <span className="w-full text-label-md text-on-surface-subtle" dir="ltr">{m.to_email} · {formatDate(m.created_at, lang, { dateStyle: "medium", timeStyle: "short" })}{m.error ? ` · ${m.error}` : ""}</span>
                </summary>
                {m.body && <pre className="mt-sm whitespace-pre-wrap rounded-md bg-surface-subtle p-md font-body text-body-md">{m.body}</pre>}
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
