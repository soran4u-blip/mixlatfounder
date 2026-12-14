"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { useParams } from "next/navigation";

const TEXT = {
  en: { title: "Something went wrong on our side", body: "The page couldn't load. Try again, or go back to the home page. If it keeps happening, contact us and mention this code:", retry: "Try again", home: "Home", contact: "Contact us" },
  ar: { title: "حدث خطأ من جهتنا", body: "تعذّر تحميل الصفحة. حاول مجددًا أو عد إلى الصفحة الرئيسية. إذا تكرّر ذلك، تواصل معنا واذكر هذا الرمز:", retry: "حاول مجددًا", home: "الرئيسية", contact: "تواصل معنا" },
};

/** Shown inside the site layout when a page fails; the digest lets the team find the matching server log. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const params = useParams<{ lang?: string }>();
  const lang = params?.lang === "ar" ? "ar" : "en";
  const t = TEXT[lang];
  const digest = error instanceof Error && "digest" in error ? String((error as Error & { digest?: string }).digest ?? "") : "";
  return (
    <div className="container-page flex flex-col items-start gap-base py-3xl">
      <h1 className="font-headline text-headline-lg text-on-surface text-balance">{t.title}</h1>
      <p className="max-w-[46ch] text-body-lg text-on-surface-muted">
        {t.body} {digest && <code dir="ltr" className="rounded bg-panel px-1.5 py-0.5 text-label-md">{digest}</code>}
      </p>
      <div className="flex flex-wrap gap-sm">
        <button type="button" onClick={() => retry()} className="btn-primary">{t.retry}</button>
        <Link href={`/${lang}`} className="btn-ghost">{t.home}</Link>
        <Link href={`/${lang}/about#contact`} className="btn-ghost">{t.contact}</Link>
      </div>
    </div>
  );
}
