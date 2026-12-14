"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Briefcase, CalendarDays, House, Rocket, UserRound } from "lucide-react";

type Labels = { home: string; startups: string; events: string; opportunities: string; account: string; signIn: string; main: string };

/**
 * Phone navigation in the style of a native app: five fixed tabs at the bottom, within thumb reach.
 * The current tab is marked by a filled pill and bolder label (not colour alone) and aria-current.
 * Hidden from the large-screen breakpoint, where the header navigation takes over.
 */
export function TabBar({ lang, labels, signedIn, unread }: { lang: "en" | "ar"; labels: Labels; signedIn: boolean; unread: number }) {
  const path = usePathname() ?? `/${lang}`;

  // Installable app: register the service worker on every page (offline page, ticket caching).
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  const accountHref = signedIn ? `/${lang}/account` : `/${lang}/login`;
  const tabs = [
    { href: `/${lang}`, label: labels.home, Icon: House, exact: true },
    { href: `/${lang}/startups`, label: labels.startups, Icon: Rocket },
    { href: `/${lang}/events`, label: labels.events, Icon: CalendarDays },
    { href: `/${lang}/opportunities`, label: labels.opportunities, Icon: Briefcase },
    { href: accountHref, label: signedIn ? labels.account : labels.signIn, Icon: UserRound, match: [`/${lang}/account`, `/${lang}/login`, `/${lang}/register`] },
  ];
  const isActive = (t: (typeof tabs)[number]) =>
    t.exact ? path === t.href : (t.match ?? [t.href]).some((h) => path === h || path.startsWith(`${h}/`));

  return (
    <nav
      aria-label={labels.main}
      className="tab-bar fixed inset-x-0 bottom-0 z-30 border-t border-outline bg-cream/95 backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-[32rem] grid-cols-5">
        {tabs.map((t) => {
          const active = isActive(t);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 pt-1.5 pb-1 text-on-surface-muted active:opacity-70"
              >
                <span
                  className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-on-surface text-cream" : "group-hover:bg-panel"
                  }`}
                >
                  <t.Icon className="size-[18px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                  {t.Icon === UserRound && unread > 0 && (
                    <span className="absolute -top-0.5 end-1.5 size-2 rounded-full bg-vibrant-coral ring-2 ring-cream" aria-hidden />
                  )}
                </span>
                <span className={`max-w-full truncate font-headline text-[10px] leading-[14px] tracking-[-0.005em] ${active ? "font-medium text-on-surface" : ""}`}>
                  {t.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
