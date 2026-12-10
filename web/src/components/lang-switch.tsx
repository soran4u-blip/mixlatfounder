"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";

export function LangSwitch({ lang, labelText }: { lang: "en" | "ar"; labelText: string }) {
  const pathname = usePathname() ?? `/${lang}`;
  const search = useSearchParams();
  const target = lang === "ar" ? "en" : "ar";
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, "");
  const qs = search?.toString();
  const href = `/${target}${rest}${qs ? `?${qs}` : ""}`;
  return (
    <Link
      href={href}
      hrefLang={target}
      lang={target}
      onClick={() => {
        document.cookie = `mixlat_lang=${target}; path=/; max-age=31536000; samesite=lax`;
      }}
      className="inline-flex items-center gap-xs rounded-md px-sm py-xs font-headline text-label-lg text-on-surface-muted hover:bg-surface-subtle hover:text-deep-teal"
    >
      <Languages className="size-4" aria-hidden /> {labelText}
    </Link>
  );
}
