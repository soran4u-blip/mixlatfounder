import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";

type Row = { id: number; action: string; target_type: string; target_id: number | null; detail: string | null; created_at: string; actor: string | null };

export default async function AdminAudit({ params }: PageProps<"/[lang]/admin/audit">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin");
  const t = getDictionary(lang);
  const rows = db()
    .prepare(
      `SELECT a.id, a.action, a.target_type, a.target_id, a.detail, a.created_at, u.name AS actor
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id ORDER BY a.id DESC LIMIT 300`,
    )
    .all() as Row[];
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.audit}</h1>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-body-md">
          <thead className="bg-surface-subtle text-label-md text-on-surface-subtle">
            <tr>
              <th className="p-md text-start">{t.events.when}</th>
              <th className="p-md text-start">Actor</th>
              <th className="p-md text-start">Action</th>
              <th className="p-md text-start">Target</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-outline">
                <td className="p-md whitespace-nowrap">{formatDate(r.created_at, lang, { dateStyle: "short", timeStyle: "short" })}</td>
                <td className="p-md">{r.actor ?? "system"}</td>
                <td className="p-md font-mono text-label-md" dir="ltr">{r.action}</td>
                <td className="p-md text-label-md" dir="ltr">{r.target_type}{r.target_id ? ` #${r.target_id}` : ""}{r.detail ? ` — ${r.detail}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
