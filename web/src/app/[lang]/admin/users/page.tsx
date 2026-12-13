import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { createResetLinkAction, setRoleAction, setUserDisabledAction } from "@/lib/actions";
import { CopyField } from "@/components/copy-field";
import { ROLES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";

type Row = { id: number; name: string; email: string; created_at: string; disabled_at: string | null; roles: string | null };

export default async function AdminUsers({ params, searchParams }: PageProps<"/[lang]/admin/users">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const q = (first(sp.q) ?? "").trim();
  const rows = db()
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at, u.disabled_at, GROUP_CONCAT(r.role) AS roles FROM users u
       LEFT JOIN user_roles r ON r.user_id = u.id
       WHERE (? = '' OR u.name LIKE ? OR u.email LIKE ?)
       GROUP BY u.id ORDER BY u.created_at DESC LIMIT 200`,
    )
    .all(q, `%${q}%`, `%${q}%`) as Row[];
  const error = formMessage(first(sp.error), lang);
  // One-time reset link from createResetLinkAction, carried in a short-lived cookie.
  const flash = first(sp.link) ? (await cookies()).get("mixlat_link")?.value : undefined;
  const resetFor = flash ? Number(flash.split(":")[0]) : 0;
  const resetLink = flash ? flash.slice(flash.indexOf(":") + 1) : null;

  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg text-deep-teal">{t.admin.users}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <form className="flex gap-sm">
        <input name="q" defaultValue={q} placeholder={t.home.search} aria-label={t.home.search} className="field" />
        <button className="btn-teal">{t.home.search}</button>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-body-md">
          <thead className="bg-surface-subtle text-label-md text-on-surface-subtle">
            <tr>
              <th className="p-md text-start">{t.common.name}</th>
              <th className="p-md text-start">{t.account.roles}</th>
              <th className="p-md text-start">{t.common.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => {
              const roles = (u.roles ?? "").split(",").filter(Boolean);
              return (
                <tr key={u.id} className="border-t border-outline align-top">
                  <td className="p-md">
                    <p className="font-headline">{u.name}</p>
                    <p className="text-label-md text-on-surface-subtle" dir="ltr">{u.email}</p>
                    <p className="text-label-md text-on-surface-subtle">{formatDate(u.created_at, lang)}</p>
                    {u.disabled_at && <span className="chip mt-xs bg-error-tint text-error">{t.security.suspended}</span>}
                  </td>
                  <td className="p-md">
                    <div className="flex flex-wrap gap-xs">
                      {roles.map((r) => (
                        <form key={r} action={setRoleAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="user_id" value={u.id} />
                          <input type="hidden" name="role" value={r} />
                          <input type="hidden" name="op" value="remove" />
                          <button className="chip hover:bg-error-tint hover:text-error" title="Remove">{label(ROLES, r, lang)} ×</button>
                        </form>
                      ))}
                    </div>
                  </td>
                  <td className="p-md">
                    <form action={setRoleAction} className="flex gap-xs">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="user_id" value={u.id} />
                      <input type="hidden" name="op" value="add" />
                      <select name="role" className="field py-xs" aria-label={t.account.roles}>
                        {Object.entries(ROLES).filter(([k]) => !roles.includes(k)).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                      </select>
                      <button className="btn-ghost py-xs">+</button>
                    </form>
                    <form action={createResetLinkAction} className="mt-xs">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="user_id" value={u.id} />
                      <button className="text-label-md text-on-surface-muted underline">{t.security.makeReset}</button>
                    </form>
                    {!roles.includes("admin") && (
                      <form action={setUserDisabledAction} className="mt-xs">
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="user_id" value={u.id} />
                        <input type="hidden" name="op" value={u.disabled_at ? "enable" : "disable"} />
                        <button className={`text-label-md underline ${u.disabled_at ? "text-on-surface-muted" : "text-error"}`}>
                          {u.disabled_at ? t.security.unsuspend : t.security.suspend}
                        </button>
                      </form>
                    )}
                    {resetLink && resetFor === u.id && (
                      <div className="mt-sm flex min-w-[18rem] flex-col gap-xs">
                        <p className="text-label-md text-on-surface-muted">{t.security.resetLink}</p>
                        <CopyField value={resetLink} label={t.security.copy} copiedLabel={t.common.linkCopied} />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
