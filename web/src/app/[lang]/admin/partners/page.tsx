import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { managePartnerMemberAction, partnerStatusAction, savePartnerAction } from "@/lib/actions";
import type { Partner } from "@/lib/data";
import { PARTNER_KINDS, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { EmptyState, Notice } from "@/components/ui";
import { Checkbox, Field, Select, TextArea } from "@/components/form-bits";
import { ImageUploadField } from "@/components/image-upload-field";
import { PartnerLogo } from "@/components/partner-logo";

export default async function AdminPartners({ params, searchParams }: PageProps<"/[lang]/admin/partners">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const p = t.pdir;
  const rows = db().prepare("SELECT * FROM partners ORDER BY sort, name_en").all() as Partner[];
  const editing = rows.find((r) => r.id === Number(first(sp.edit)));
  const memberRows = editing ? db().prepare("SELECT u.id, u.name, u.email FROM partner_members pm JOIN users u ON u.id = pm.user_id WHERE pm.partner_id = ? ORDER BY u.name").all(editing.id) as { id: number; name: string; email: string }[] : [];
  const userChoices = db().prepare("SELECT id, name, email FROM users ORDER BY name LIMIT 500").all() as { id: number; name: string; email: string }[];
  const base = `/${lang}/admin/partners`;
  const code = first(sp.error);
  const error = formMessage(code, lang);
  const imageError = code?.startsWith("image_") ? error : null;
  const draft = error && !imageError ? await takeDraft(editing ? `${base}?edit=${editing.id}` : base) : null;
  const d: Record<string, string> = draft?.values ?? (editing
    ? {
        name_en: editing.name_en, name_ar: editing.name_ar ?? "", kind: editing.kind, website: editing.website ?? "",
        description_en: editing.description_en, description_ar: editing.description_ar ?? "", sort: String(editing.sort),
        logo_consent: editing.logo_consent ? "on" : "", consent_ref: editing.consent_ref ?? "",
      }
    : {});
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg">{p.adminTitle}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {first(sp.logo) && <Notice kind="success">{first(sp.logo) === "removed" ? t.img.removed : t.img.saved}</Notice>}
      {error && !imageError && <Notice kind="error">{error}</Notice>}

      <form key={`${draft?.token ?? ""}-${editing?.id ?? "new"}`} action={savePartnerAction} className="card grid gap-base sm:grid-cols-2">
        <h2 className="font-headline text-title-lg sm:col-span-2">{editing ? p.editing : p.create}</h2>
        <input type="hidden" name="lang" value={lang} />
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <Field label={p.nameEn} name="name_en" defaultValue={d.name_en} required />
        <Field label={p.nameAr} name="name_ar" defaultValue={d.name_ar} dir="rtl" />
        <Select label={p.kind} name="kind" defaultValue={d.kind} options={PARTNER_KINDS} lang={lang} required />
        <Field label={p.website} name="website" defaultValue={d.website} type="url" dir="ltr" placeholder="https://" />
        <TextArea label={p.descEn} name="description_en" defaultValue={d.description_en} required rows={4} dir="ltr" />
        <TextArea label={p.descAr} name="description_ar" defaultValue={d.description_ar} rows={4} dir="rtl" />
        <Field label={p.sort} name="sort" defaultValue={d.sort ?? "100"} type="number" dir="ltr" />
        <fieldset className="flex flex-col gap-sm rounded-md border border-outline p-md sm:col-span-2">
          <Checkbox label={p.consent} name="logo_consent" defaultChecked={d.logo_consent === "on"} />
          <Field label={p.consentRef} name="consent_ref" defaultValue={d.consent_ref} />
        </fieldset>
        <div className="flex flex-wrap gap-sm sm:col-span-2">
          <button className="btn-primary">{t.common.save}</button>
          {editing && <Link href={base} className="btn-ghost">{t.announce.cancel}</Link>}
        </div>
      </form>

      {editing && (
        <section id="logo" className="card scroll-mt-24">
          <h2 className="font-headline text-title-lg">{t.img.logo}: {editing.name_en}</h2>
          <form method="post" action={`/api/v1/partners/${editing.id}/logo`} encType="multipart/form-data" className="mt-base flex flex-col gap-base">
            <input type="hidden" name="lang" value={lang} />
            <div className="flex items-center gap-base">
              <PartnerLogo p={editing} lang={lang} />
              <div className="min-w-0 flex-1">
                <ImageUploadField id="partner-logo" label={editing.logo ? t.img.replace : t.img.upload} hint={t.img.hint} tooBig={t.img.tooBig} notImage={t.img.notImage} error={imageError} required />
              </div>
            </div>
            <div className="flex flex-wrap gap-sm">
              <button className="btn-primary">{t.img.save}</button>
              {editing.logo && <button name="op" value="delete" className="btn border border-error text-error" formNoValidate>{t.img.remove}</button>}
            </div>
          </form>
        </section>
      )}

      {editing && (
        <section className="card">
          <h2 className="font-headline text-title-lg">Workspace access</h2>
          <p className="mt-xs text-body-md text-on-surface-muted">Assign trusted organisation representatives. Assigned users receive the Partner role and can manage opportunity submissions for this organisation.</p>
          {memberRows.length ? (
            <ul className="mt-base divide-y divide-outline">
              {memberRows.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-sm py-sm">
                  <div className="min-w-0 flex-1"><p className="font-headline text-label-lg">{m.name}</p><p className="text-label-md text-on-surface-subtle" dir="ltr">{m.email}</p></div>
                  <form action={managePartnerMemberAction}>
                    <input type="hidden" name="lang" value={lang} /><input type="hidden" name="partner_id" value={editing.id} />
                    <input type="hidden" name="user_id" value={m.id} /><input type="hidden" name="op" value="remove" />
                    <button className="btn-ghost min-h-9">Remove access</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="mt-sm text-body-md text-on-surface-subtle">No users have access to this organisation workspace yet.</p>}
          <form action={managePartnerMemberAction} className="mt-base flex flex-wrap items-end gap-sm border-t border-outline pt-base">
            <input type="hidden" name="lang" value={lang} /><input type="hidden" name="partner_id" value={editing.id} /><input type="hidden" name="op" value="add" />
            <div className="min-w-0 flex-1"><label className="label" htmlFor="partner-member-user">Assign user</label>
              <select id="partner-member-user" name="user_id" className="field" required defaultValue="">
                <option value="" disabled>Select an account</option>
                {userChoices.filter((u) => !memberRows.some((m) => m.id === u.id)).map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
              </select>
            </div>
            <button className="btn-primary">Grant workspace access</button>
          </form>
        </section>
      )}
      {rows.length === 0 ? (
        <EmptyState>{p.none}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-base">
          {rows.map((r) => (
            <li key={r.id} className={`card flex flex-col gap-sm ${editing?.id === r.id ? "ring-2 ring-deep-teal" : ""}`}>
              <div className="flex items-center gap-base">
                <PartnerLogo p={r} lang={lang} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-headline text-title-md">{pick(r, "name", lang)}</h3>
                  <p className="text-label-md text-on-surface-subtle">{label(PARTNER_KINDS, r.kind, lang)}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-sm">
                <span className="chip">{r.status === "published" ? p.published : p.draft}</span>
                {r.logo_consent ? (
                  <span className="chip text-success"><ShieldCheck className="size-4" aria-hidden /> {r.consent_ref}</span>
                ) : (
                  <span className="chip text-warning"><ShieldAlert className="size-4" aria-hidden /> {p.noConsent}</span>
                )}
              </div>
              <div className="flex flex-wrap items-start gap-sm">
                <form action={partnerStatusAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="op" value={r.status === "published" ? "unpublish" : "publish"} />
                  <button className={r.status === "published" ? "btn-ghost min-h-9" : "btn-primary min-h-9"} disabled={!r.logo_consent && r.status !== "published"} aria-describedby={!r.logo_consent ? `consent-${r.id}` : undefined}>
                    {r.status === "published" ? p.unpublish : p.publish}
                  </button>
                </form>
                <Link href={`${base}?edit=${r.id}`} className="btn-ghost min-h-9">{t.announce.edit}</Link>
                {r.status === "published" && <Link href={`/${lang}/partners/${r.slug}`} className="btn-ghost min-h-9">{p.view}</Link>}
                <details>
                  <summary className="btn min-h-9 cursor-pointer list-none border border-error text-error">{t.announce.del}</summary>
                  <form action={partnerStatusAction} className="mt-sm flex flex-col gap-sm rounded-md border border-error bg-error-tint p-md">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="op" value="delete" />
                    <button className="btn min-h-9 self-start bg-error text-white">{t.announce.confirmYes}</button>
                  </form>
                </details>
              </div>
              {!r.logo_consent && r.status !== "published" && <p id={`consent-${r.id}`} className="text-label-md text-on-surface-subtle">{p.consentNeeded}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
