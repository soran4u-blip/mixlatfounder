import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, nowIso } from "@/lib/db";
import { getDictionary, isLocale } from "@/lib/i18n";
import { hashSecret } from "@/lib/auth";
import { resetPasswordAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";
import { Field } from "@/components/form-bits";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage({ params, searchParams }: PageProps<"/[lang]/reset/[token]">) {
  const { lang, token } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const valid = !!db()
    .prepare("SELECT 1 FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashSecret(token), nowIso());
  const error = formMessage(first(sp.error), lang);
  return (
    <div className="container-page max-w-[28rem] py-3xl">
      <h1 className="font-headline text-headline-md">{t.security.resetTitle}</h1>
      {!valid ? (
        <div className="mt-lg flex flex-col gap-base">
          <Notice kind="error">{t.security.resetInvalid}</Notice>
          <Link href={`/${lang}/forgot-password`} className="btn-primary self-start">{t.mail.newLink}</Link>
        </div>
      ) : (
        <form action={resetPasswordAction} className="card mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="token" value={token} />
          {error && <Notice kind="error">{error}</Notice>}
          <Field label={t.security.newPassword} name="password" type="password" required autoComplete="new-password" hint={t.auth.weak} dir="ltr" />
          <button className="btn-primary">{t.security.resetBtn}</button>
        </form>
      )}
    </div>
  );
}
