import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KeyRound } from "lucide-react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { requestResetAction } from "@/lib/actions";
import { first, formMessage } from "@/lib/form-messages";
import { Notice } from "@/components/ui";
import { Field, Honeypot } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).security.forgotTitle, robots: { index: false } } : {};
}

export default async function ForgotPasswordPage({ params, searchParams }: PageProps<"/[lang]/forgot-password">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  return (
    <div className="container-page flex max-w-[30rem] flex-col py-3xl">
      <span className="flex size-14 items-center justify-center rounded-full bg-panel"><KeyRound className="size-6" aria-hidden /></span>
      <h1 className="mt-base font-headline text-headline-md">{t.security.forgotTitle}</h1>
      <p className="mt-sm text-body-md text-on-surface-muted">{t.mail.forgotIntro}</p>
      {first(sp.sent) ? (
        <div className="mt-lg flex flex-col gap-sm">
          <Notice kind="success">{t.mail.resetSent}</Notice>
          <p className="text-body-md text-on-surface-muted">{t.mail.spam}</p>
          <Link href={`/${lang}/login`} className="btn-primary self-start">{t.mail.backToLogin}</Link>
        </div>
      ) : (
        <form action={requestResetAction} className="card relative mt-lg flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <Honeypot />
          {error && <Notice kind="error">{error}</Notice>}
          <Field label={t.common.email} name="email" type="email" required autoComplete="email" dir="ltr" />
          <button className="btn-primary">{t.mail.sendReset}</button>
        </form>
      )}
      <p className="mt-lg text-body-md text-on-surface-muted">
        {t.mail.orAdmin}{" "}
        <Link href={`/${lang}/about?topic=support#contact`} className="underline">{t.security.forgotCta}</Link>
      </p>
    </div>
  );
}
