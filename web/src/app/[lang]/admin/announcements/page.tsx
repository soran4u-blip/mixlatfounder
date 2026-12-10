import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { announcementStatusAction, saveAnnouncementAction } from "@/lib/actions";
import type { Announcement } from "@/lib/data";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { EmptyState, Notice } from "@/components/ui";
import { Checkbox, Field, TextArea } from "@/components/form-bits";

export default async function AdminAnnouncements({ params, searchParams }: PageProps<"/[lang]/admin/announcements">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const a = t.announce;
  const rows = db().prepare("SELECT * FROM announcements ORDER BY created_at DESC LIMIT 100").all() as Announcement[];
  const editing = rows.find((r) => r.id === Number(first(sp.edit)));
  const base = `/${lang}/admin/announcements`;
  const error = formMessage(first(sp.error), lang);
  const draft = error ? await takeDraft(editing ? `${base}?edit=${editing.id}` : base) : null;
  // Draft (after a rejection) wins over the stored row, which wins over empty.
  const d: Record<string, string> = draft?.values ?? (editing
    ? { title_en: editing.title_en, title_ar: editing.title_ar ?? "", body_en: editing.body_en, body_ar: editing.body_ar ?? "", link: editing.link ?? "", show_banner: editing.show_banner ? "on" : "", image_id: editing.image_id ? String(editing.image_id) : "" }
    : {});
  const media = db().prepare("SELECT id, alt_en FROM media ORDER BY id DESC LIMIT 200").all() as { id: number; alt_en: string }[];
  const title = (r: Announcement) => (lang === "ar" ? r.title_ar ?? r.title_en : r.title_en);
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg">{a.title}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <form key={`${draft?.token ?? ""}-${editing?.id ?? "new"}`} action={saveAnnouncementAction} className="card grid gap-base sm:grid-cols-2">
        <h2 className="font-headline text-title-lg sm:col-span-2">{editing ? a.editing : a.create}</h2>
        <input type="hidden" name="lang" value={lang} />
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <Field label={a.titleEn} name="title_en" defaultValue={d.title_en} required />
        <Field label={a.titleAr} name="title_ar" defaultValue={d.title_ar} dir="rtl" />
        <TextArea label={a.bodyEn} name="body_en" defaultValue={d.body_en} required rows={4} />
        <TextArea label={a.bodyAr} name="body_ar" defaultValue={d.body_ar} rows={4} dir="rtl" />
        <div className="sm:col-span-2"><Field label={a.link} name="link" defaultValue={d.link} type="url" dir="ltr" placeholder="https://" /></div>
        <div>
          <label htmlFor="image_id" className="label">{t.cms.image}</label>
          <select id="image_id" name="image_id" defaultValue={d.image_id ?? ""} aria-describedby="image-hint" className="field">
            <option value="">{t.cms.noImage}</option>
            {media.map((m) => <option key={m.id} value={m.id}>{m.alt_en}</option>)}
          </select>
          <p id="image-hint" className="mt-xs text-label-md text-on-surface-subtle"><a href={`/${lang}/admin/media`} className="underline">{t.cms.imageHint}</a></p>
        </div>
        <div className="sm:col-span-2"><Checkbox label={a.banner} name="show_banner" defaultChecked={d.show_banner === "on"} /></div>
        <div className="flex flex-wrap gap-sm sm:col-span-2">
          <button className="btn-primary">{editing ? t.common.save : `${t.common.save} (${a.draft})`}</button>
          {editing && <Link href={base} className="btn-ghost">{a.cancel}</Link>}
        </div>
      </form>
      {rows.length === 0 ? (
        <EmptyState>{a.none}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-base">
          {rows.map((r) => (
            <li key={r.id} className={`card flex flex-col gap-sm ${editing?.id === r.id ? "ring-2 ring-deep-teal" : ""}`}>
              <h3 className="font-headline text-title-md">{title(r)}</h3>
              <div className="flex flex-wrap items-center gap-sm">
                <span className="chip">{r.status === "published" ? a.published : a.draft}</span>
                {r.show_banner ? <span className="chip">{a.bannerChip}</span> : null}
                <span className="text-label-md text-on-surface-subtle">{formatDate(r.published_at ?? r.created_at, lang)}</span>
              </div>
              <p className="whitespace-pre-line text-body-md text-on-surface-muted">{lang === "ar" ? r.body_ar ?? r.body_en : r.body_en}</p>
              <div className="flex flex-wrap items-start gap-sm">
                <form action={announcementStatusAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="op" value={r.status === "published" ? "unpublish" : "publish"} />
                  <button className={r.status === "published" ? "btn-ghost min-h-9" : "btn-primary min-h-9"}>
                    {r.status === "published" ? a.unpublish : a.publish}
                  </button>
                </form>
                <Link href={`${base}?edit=${r.id}`} className="btn-ghost min-h-9">{a.edit}</Link>
                {/* Destructive: two-step confirmation instead of an instant delete. */}
                <details className="group">
                  <summary className="btn min-h-9 cursor-pointer list-none border border-error text-error">{a.del}</summary>
                  <form action={announcementStatusAction} className="mt-sm flex flex-col gap-sm rounded-md border border-error bg-error-tint p-md">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="op" value="delete" />
                    <p className="text-body-md text-error">{a.confirmDel}</p>
                    <button className="btn min-h-9 self-start bg-error text-white">{a.confirmYes}</button>
                  </form>
                </details>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
