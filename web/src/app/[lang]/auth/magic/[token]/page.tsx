import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, nowIso } from "@/lib/db";
import { getDictionary, isLocale } from "@/lib/i18n";
import { hashSecret } from "@/lib/auth";
import { consumeMagicLinkAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/auth/magic/[token]">): Promise<Metadata> {
  const { lang } = await params;
  return { title: isLocale(lang) ? getDictionary(lang).mail.magicPage : undefined, robots: { index: false }, referrer: "no-referrer" };
}

export default async function MagicLinkPage({ params, searchParams }: PageProps<"/[lang]/auth/magic/[token]">) {
  const { lang, token } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const valid = !!db()
    .prepare("SELECT 1 FROM magic_links WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashSecret(token), nowIso());
  const next = first(sp.next) ?? "";
  return (
    <div className="container-page max-w-[28rem] py-3xl">
      <h1 className="font-headline text-headline-md">{t.mail.magicPage}</h1>
      {first(sp.error) === "disabled" ? (
        <div className="mt-lg"><Notice kind="error">{formMessage("disabled", lang)}</Notice></div>
      ) : !valid ? (
        <div className="mt-lg flex flex-col gap-base">
          <Notice kind="error">{formMessage("link", lang)}</Notice>
          <Link href={`/${lang}/login`} className="btn-primary self-start">{t.mail.newLink}</Link>
        </div>
      ) : (
        <form action={consumeMagicLinkAction} className="card mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="next" value={next.startsWith(`/${lang}/`) ? next : ""} />
          <p className="text-body-md text-on-surface-muted">{t.mail.magicBody}</p>
          <button className="btn-primary">{t.mail.magicBtn}</button>
        </form>
      )}
    </div>
  );
}
