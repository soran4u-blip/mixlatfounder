import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, formatNumber } from "@/lib/i18n";
import { requireRole } from "@/lib/auth";
import { deleteMediaAction } from "@/lib/actions";
import { imageUrl } from "@/lib/image-url";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice } from "@/components/ui";
import { Field } from "@/components/form-bits";
import { ImageUploadField } from "@/components/image-upload-field";
import { CopyField } from "@/components/copy-field";

type Media = { id: number; file: string; alt_en: string; alt_ar: string | null; width: number; height: number; bytes: number; created_at: string };

export default async function MediaLibrary({ params, searchParams }: PageProps<"/[lang]/admin/media">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await requireRole(lang, "admin", "editor");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const c = t.cms;
  const code = first(sp.error);
  const error = formMessage(code, lang);
  const rows = db().prepare("SELECT * FROM media ORDER BY id DESC LIMIT 200").all() as Media[];
  return (
    <div className="flex flex-col gap-lg">
      <h1 className="font-headline text-headline-lg">{c.media}</h1>
      {first(sp.saved) && <Notice kind="success">{t.account.saved}</Notice>}
      {error && !code?.startsWith("image_") && <Notice kind="error">{error}</Notice>}
      <form method="post" action="/api/v1/media" encType="multipart/form-data" className="card grid gap-base sm:grid-cols-2">
        <h2 className="font-headline text-title-lg sm:col-span-2">{c.upload}</h2>
        <input type="hidden" name="lang" value={lang} />
        <div className="sm:col-span-2">
          <ImageUploadField id="media-file" label={c.upload} hint={c.mediaHint} tooBig={t.img.tooBig} notImage={t.img.notImage} error={code?.startsWith("image_") ? error : null} required />
        </div>
        <Field label={c.altEn} name="alt_en" required dir="ltr" />
        <Field label={c.altAr} name="alt_ar" dir="rtl" />
        <p className="-mt-sm text-label-md text-on-surface-subtle sm:col-span-2">{c.altHint}</p>
        <div className="sm:col-span-2"><button className="btn-primary">{c.upload}</button></div>
      </form>
      {rows.length === 0 ? (
        <EmptyState>{c.noMedia}</EmptyState>
      ) : (
        <ul className="grid gap-base sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((m) => (
            <li key={m.id} className="card flex flex-col gap-sm p-md">
              <Image src={imageUrl(m.file)!} alt={(lang === "ar" ? m.alt_ar : null) ?? m.alt_en} width={m.width} height={m.height} unoptimized className="aspect-video w-full rounded-md bg-surface-subtle object-contain" />
              <p className="text-body-md">{(lang === "ar" ? m.alt_ar : null) ?? m.alt_en}</p>
              <p className="text-label-md text-on-surface-subtle" dir="ltr">{m.width}×{m.height} · {formatNumber(Math.round(m.bytes / 1024), lang)} KB · {formatDate(m.created_at, lang)}</p>
              <CopyField value={imageUrl(m.file)!} label={c.copy} copiedLabel={t.common.linkCopied} />
              <details>
                <summary className="btn min-h-9 cursor-pointer list-none self-start border border-error text-error">{c.del}</summary>
                <form action={deleteMediaAction} className="mt-sm flex flex-col gap-sm rounded-md border border-error bg-error-tint p-md">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={m.id} />
                  <p className="text-body-md text-error">{c.confirmDel}</p>
                  <button className="btn min-h-9 self-start bg-error text-white">{t.announce.confirmYes}</button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
