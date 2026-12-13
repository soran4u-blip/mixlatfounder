import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, nowIso } from "@/lib/db";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { getCurrentUser, hashSecret } from "@/lib/auth";
import { getStartupById } from "@/lib/data";
import { acceptInviteAction } from "@/lib/actions";
import { formMessage } from "@/lib/form-messages";
import { Notice, StartupLogo } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: PageProps<"/[lang]/invite/[token]">) {
  const { lang, token } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang).invite;
  const row = db()
    .prepare("SELECT startup_id, title FROM startup_invites WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?")
    .get(hashSecret(token), nowIso()) as { startup_id: number; title: string } | undefined;
  const s = row ? getStartupById(row.startup_id) : undefined;
  const user = await getCurrentUser();
  return (
    <div className="container-page max-w-[32rem] py-3xl">
      <h1 className="font-headline text-headline-md">{t.joinTitle}</h1>
      {!row || !s ? (
        <div className="mt-lg"><Notice kind="error">{t.invalid}</Notice></div>
      ) : (
        <div className="card mt-lg flex flex-col items-center gap-base text-center">
          <StartupLogo s={s} size="lg" />
          <p className="text-body-lg">
            {t.joinBody} <strong>{pick(s, "name", lang)}</strong> {t.as} <strong>{row.title}</strong>.
          </p>
          {user && !user.email_verified_at ? (
            <>
              <Notice kind="error">{formMessage("unverified", lang)}</Notice>
              <Link href={`/${lang}/account`} className="btn-primary">{getDictionary(lang).nav.account}</Link>
            </>
          ) : user ? (
            <form action={acceptInviteAction}>
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="token" value={token} />
              <button className="btn-primary">{t.accept}</button>
            </form>
          ) : (
            <Link href={`/${lang}/login?next=/${lang}/invite/${token}`} className="btn-primary">{t.signIn}</Link>
          )}
        </div>
      )}
    </div>
  );
}
