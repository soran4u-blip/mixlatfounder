import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, nowIso } from "@/lib/db";
import { getDictionary, isLocale } from "@/lib/i18n";
import { hashSecret } from "@/lib/auth";
import { confirmEmailAction } from "@/lib/actions";
import { formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/auth/verify/[token]">): Promise<Metadata> {
  const { lang } = await params;
  return { title: isLocale(lang) ? getDictionary(lang).mail.verifyPage : undefined, robots: { index: false }, referrer: "no-referrer" };
}

export default async function VerifyEmailPage({ params }: PageProps<"/[lang]/auth/verify/[token]">) {
  const { lang, token } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const valid = !!db()
    .prepare("SELECT 1 FROM email_verifications v JOIN users u ON u.id = v.user_id WHERE v.token_hash = ? AND v.used_at IS NULL AND v.expires_at > ? AND v.email = u.email")
    .get(hashSecret(token), nowIso());
  return (
    <div className="container-page max-w-[28rem] py-3xl">
      <h1 className="font-headline text-headline-md">{t.mail.verifyPage}</h1>
      {!valid ? (
        <div className="mt-lg flex flex-col gap-base">
          <Notice kind="error">{formMessage("link", lang)}</Notice>
          <Link href={`/${lang}/account`} className="btn-primary self-start">{t.mail.verifyResend}</Link>
        </div>
      ) : (
        <form action={confirmEmailAction} className="card mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="token" value={token} />
          <p className="text-body-md text-on-surface-muted">{t.mail.verifyBody}</p>
          <button className="btn-primary">{t.mail.verifyBtn}</button>
        </form>
      )}
    </div>
  );
}
