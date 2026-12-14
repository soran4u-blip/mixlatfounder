import Link from "next/link";
import { localNext } from "@/lib/text";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { loginAction, requestMagicLinkAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice } from "@/components/ui";
import { Field } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/login">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).auth.login, robots: { index: false } } : {};
}

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (await getCurrentUser()) redirect(`/${lang}/account`);
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/login`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  const next = first(sp.next) ?? d.next ?? "";
  return (
    <div className="container-page flex justify-center pt-2xl">
      <div className="card w-full max-w-[28rem] p-xl">
        <h1 className="font-headline text-headline-md text-deep-teal">{t.auth.loginTitle}</h1>
        {first(sp.reset) && <div className="mt-base"><Notice kind="success">{t.security.resetDone}</Notice></div>}
        {first(sp.verified) && <div className="mt-base"><Notice kind="success">{t.mail.verifyDone}</Notice></div>}
        {first(sp.magic) && (
          <div className="mt-base flex flex-col gap-xs">
            <Notice kind="success">{t.mail.magicSent}</Notice>
            <p className="text-label-lg text-on-surface-muted">{t.mail.spam}</p>
          </div>
        )}
        {error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
        <form key={draft?.token} action={loginAction} className="mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="next" value={localNext(next, lang)} />
          <Field label={t.common.email} name="email" defaultValue={d.email} type="email" required autoComplete="email" dir="ltr" />
          <Field label={t.common.password} name="password" defaultValue={d.password} type="password" required autoComplete="current-password" dir="ltr" />
          <Link href={`/${lang}/forgot-password`} className="-my-sm inline-flex min-h-11 items-center self-end text-label-lg text-on-surface-muted underline">{t.security.forgot}</Link>
          <button className="btn-primary h-11">{t.auth.login}</button>
          {/* Same email field, second path: passwordless link (no retyping; one form, two clear choices). */}
          <div className="flex items-center gap-sm text-label-md text-on-surface-subtle" aria-hidden>
            <span className="h-px flex-1 bg-outline" />{t.mail.or}<span className="h-px flex-1 bg-outline" />
          </div>
          <button formAction={requestMagicLinkAction} formNoValidate className="btn-ghost h-11">{t.mail.sendMagic}</button>
        </form>
        <p className="mt-lg text-center text-body-md text-on-surface-subtle">
          {t.auth.noAccount}{" "}
          <Link href={next.startsWith(`/${lang}/`) ? `/${lang}/register?next=${encodeURIComponent(next)}` : `/${lang}/register`} className="font-headline text-deep-teal underline">{t.nav.join}</Link>
        </p>
      </div>
    </div>
  );
}
