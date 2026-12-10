import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate, getDictionary, isLocale } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { resetPageAction, savePageAction } from "@/lib/actions";
import { DOCS, EDITABLE_PAGES, docToText, getPageRow } from "@/lib/legal-docs";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice } from "@/components/ui";
import { Checkbox, Field } from "@/components/form-bits";

export default async function AdminPages({ params, searchParams }: PageProps<"/[lang]/admin/pages">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const c = t.cms;
  const base = `/${lang}/admin/pages`;
  const editing = EDITABLE_PAGES.find((s) => s === first(sp.edit));
  const error = formMessage(first(sp.error), lang);
  const draft = error && editing ? await takeDraft(`${base}?edit=${editing}`) : null;
  const row = editing ? getPageRow(editing) : undefined;
  const d: Record<string, string> = draft?.values ?? (editing
    ? row
      ? { title_en: row.title_en, title_ar: row.title_ar ?? "", body_en: row.body_en, body_ar: row.body_ar ?? "", is_draft: row.is_draft ? "on" : "" }
      : { title_en: DOCS[editing].en.title, title_ar: DOCS[editing].ar.title, body_en: docToText(DOCS[editing].en), body_ar: docToText(DOCS[editing].ar), is_draft: "on" }
    : {});
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg">{c.pages}</h1>
      {first(sp.saved) && <Notice kind="success">{c.saved}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <ul className="flex flex-col gap-base">
        {EDITABLE_PAGES.map((slug) => {
          const r = getPageRow(slug);
          return (
            <li key={slug} className={`card flex flex-wrap items-center gap-sm ${editing === slug ? "ring-2 ring-deep-teal" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="font-headline text-title-md">{(lang === "ar" ? r?.title_ar : r?.title_en) ?? DOCS[slug][lang].title}</p>
                <p className="text-label-md text-on-surface-subtle">
                  <span dir="ltr">/legal/{slug}</span> · {r ? `${c.lastEdit}: ${formatDate(r.updated_at, lang, { dateStyle: "medium", timeStyle: "short" })}` : c.defaultText}
                </p>
              </div>
              <Link href={`/${lang}/legal/${slug}`} className="btn-ghost min-h-9">{t.pdir.view}</Link>
              <Link href={`${base}?edit=${slug}#editor`} className="btn-primary min-h-9">{c.edit}</Link>
            </li>
          );
        })}
      </ul>
      {editing && (
        <form id="editor" key={draft?.token ?? editing} action={savePageAction} className="card grid scroll-mt-24 gap-base lg:grid-cols-2">
          <h2 className="font-headline text-title-lg lg:col-span-2">{c.editing}: {DOCS[editing][lang].title}</h2>
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="slug" value={editing} />
          <Field label={c.titleEn} name="title_en" defaultValue={d.title_en} required dir="ltr" />
          <Field label={c.titleAr} name="title_ar" defaultValue={d.title_ar} dir="rtl" />
          <p id="body-hint" className="text-label-md text-on-surface-subtle lg:col-span-2">{c.bodyHint}</p>
          {(["en", "ar"] as const).map((l) => (
            <div key={l}>
              <label htmlFor={`body_${l}`} className="label">{l === "en" ? c.bodyEn : c.bodyAr}{l === "en" && <span className="text-coral-text"> *</span>}</label>
              <textarea id={`body_${l}`} name={`body_${l}`} defaultValue={d[`body_${l}`]} required={l === "en"} rows={18} dir={l === "en" ? "ltr" : "rtl"} aria-describedby="body-hint" className="field font-body" />
            </div>
          ))}
          <div className="lg:col-span-2"><Checkbox label={c.isDraft} name="is_draft" defaultChecked={d.is_draft === "on"} /></div>
          <div className="flex flex-wrap gap-sm lg:col-span-2">
            <button className="btn-primary">{t.common.save}</button>
            <Link href={base} className="btn-ghost">{t.announce.cancel}</Link>
            {row && <button formAction={resetPageAction} formNoValidate className="btn border border-error text-error">{c.reset}</button>}
          </div>
        </form>
      )}
    </div>
  );
}
