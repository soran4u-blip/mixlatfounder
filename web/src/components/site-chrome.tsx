import Link from "next/link";
import { MenuDetails } from "@/components/menu-details";
import { Suspense } from "react";
import { Bell, Menu, UserRound } from "lucide-react";
import { NavLinks } from "./nav-links";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { unreadNotificationCount } from "@/lib/data";
import { signOutAction } from "@/lib/actions";
import { LangSwitch } from "./lang-switch";
import { TabBar } from "./tab-bar";

/** Bold text wordmark with an orange full stop, in the style of the reference site's logotype. */
export function Logo({ lang }: { lang: Locale }) {
  const t = getDictionary(lang);
  return (
    <Link href={`/${lang}`} className="font-headline text-[26px] font-bold leading-none tracking-[-0.04em] text-on-surface [:lang(ar)_&]:tracking-normal" aria-label={t.brand.name}>
      {t.brand.name}<span className="text-vibrant-coral">.</span>
    </Link>
  );
}

async function UserMenu({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).nav;
  const user = await getCurrentUser();
  const unread = user ? unreadNotificationCount(user.id) : 0;
  if (!user) {
    return (
      <div className="flex items-center gap-sm">
        <Link href={`/${lang}/login`} className="btn px-md text-on-surface-muted hover:text-deep-teal">{t.signIn}</Link>
        <Link href={`/${lang}/register`} className="btn-primary">{t.join}</Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-sm">
      {unread > 0 && (
        <Link href={`/${lang}/account#notifications`} className="btn-ghost relative px-sm" aria-label={`${getDictionary(lang).bookmarks.notificationsTitle} (${unread})`} title={getDictionary(lang).bookmarks.notificationsTitle}>
          <Bell className="size-4 text-coral-text" aria-hidden />
          <span className="rounded-full bg-vibrant-coral px-1.5 text-[11px] font-bold leading-4 text-white tabular-nums">{unread}</span>
        </Link>
      )}
      {hasRole(user, "admin", "organizer", "editor") && (
        <Link href={`/${lang}/admin`} className="btn-ghost">{t.admin}</Link>
      )}
      <Link href={`/${lang}/account`} className="btn-teal" title={user.name} aria-label={t.account}>
        {/* Name shown in the phone menu and on wide screens; icon only in the tight desktop range. */}
        <UserRound className="size-4" aria-hidden /> <span className="lg:hidden xl:inline">{t.account}</span>
      </Link>
      <form action={signOutAction}>
        <input type="hidden" name="lang" value={lang} />
        <button className="btn px-sm text-on-surface-subtle hover:text-coral-text">{t.signOut}</button>
      </form>
    </div>
  );
}

export function SiteHeader({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).nav;
  const links = [
    { href: `/${lang}/startups`, text: t.startups },
    { href: `/${lang}/events`, text: t.events },
    { href: `/${lang}/opportunities`, text: t.opportunities },
    { href: `/${lang}/programs`, text: t.programs },
    { href: `/${lang}/partners`, text: t.partners },
  ];
  const d = getDictionary(lang);
  const moreLinks = [
    [`/${lang}/programs`, t.programs], [`/${lang}/partners`, t.partners],
    [`/${lang}/investors`, d.investors.nav], [`/${lang}/people`, d.people.title], [`/${lang}/news`, d.footer.news],
    [`/${lang}/about`, d.footer.aboutLink], [`/${lang}/about#contact`, d.footer.contact],
  ] as const;
  return (
    <header className="site-header sticky top-0 z-30 border-b border-transparent bg-cream/95 backdrop-blur transition-colors duration-250 [.scrolled_&]:border-outline/70">
      <div className="container-page flex h-16 items-center justify-between gap-base">
        <Logo lang={lang} />
        <NavLinks links={links} variant="desktop" />
        <div className="hidden items-center gap-sm lg:flex">
          <Suspense fallback={null}>
            <LangSwitch lang={lang} labelText={t.language} />
          </Suspense>
          <Suspense fallback={<span className="w-40" />}>
            <UserMenu lang={lang} />
          </Suspense>
        </div>
        <MenuDetails className="relative z-40 lg:hidden">
          <summary className="btn-ghost list-none" aria-label={t.menu}>
            <Menu className="size-5" aria-hidden />
          </summary>
          <div className="absolute end-0 top-12 flex w-72 flex-col gap-sm rounded-lg border border-outline bg-surface p-base shadow-card-hover">
            <Suspense fallback={null}>
              <LangSwitch lang={lang} labelText={t.language} />
            </Suspense>
            <Suspense fallback={null}>
              <UserMenu lang={lang} />
            </Suspense>
            {/* Sections that don't fit in the scrolling bar: reachable from the menu, not only from the footer. */}
            <ul className="flex flex-col border-t border-outline pt-sm text-label-lg">
              {moreLinks.map(([href, text]) => (
                <li key={href}><Link href={href} className="flex min-h-11 items-center rounded-md px-sm hover:bg-surface-subtle">{text}</Link></li>
              ))}
            </ul>
          </div>
        </MenuDetails>
      </div>
    </header>
  );
}

/** Light, centred footer: wordmark, short links, small print (reference-site style). */
export function SiteFooter({ lang }: { lang: Locale }) {
  const t = getDictionary(lang);
  const links = [
    [`/${lang}/startups`, t.nav.startups], [`/${lang}/events`, t.nav.events],
    [`/${lang}/opportunities`, t.nav.opportunities], [`/${lang}/programs`, t.nav.programs], [`/${lang}/partners`, t.nav.partners], [`/${lang}/investors`, t.investors.nav], [`/${lang}/people`, t.people.title],
    [`/${lang}/about`, t.footer.aboutLink], [`/${lang}/news`, t.footer.news], [`/${lang}/about#contact`, t.footer.contact],
    [`/${lang}/legal/privacy`, t.footer.privacy], [`/${lang}/legal/terms`, t.footer.terms],
  ];
  return (
    <footer className="mt-4xl border-t border-outline">
      <div className="container-page flex flex-col items-center gap-base py-2xl text-center">
        <p className="font-headline text-[28px] font-bold tracking-[-0.04em] text-on-surface [:lang(ar)_&]:tracking-normal">
          {t.brand.name}<span className="text-vibrant-coral">.</span>
        </p>
        <p className="text-body-md text-on-surface-muted">{t.brand.tagline}</p>
        <p className="max-w-[36rem] text-label-md text-on-surface-subtle">{t.footer.about}</p>
        <ul className="flex flex-wrap justify-center gap-x-lg gap-y-sm text-label-lg text-on-surface-muted">
          {links.map(([href, text]) => (
            <li key={href}><Link href={href} className="hover:text-on-surface hover:underline">{text}</Link></li>
          ))}
        </ul>
        <p className="text-label-md text-on-surface-subtle">© {new Date().getFullYear()} Mixlat · {t.footer.rights}</p>
      </div>
    </footer>
  );
}

/** Phone tab bar (see tab-bar.tsx); knows whether someone is signed in so the last tab says "Sign in" or "My account". */
export async function MobileTabBar({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).nav;
  const user = await getCurrentUser();
  return (
    <TabBar
      lang={lang}
      signedIn={!!user}
      unread={user ? unreadNotificationCount(user.id) : 0}
      labels={{ ...t.tabs, account: t.account, signIn: t.signIn }}
    />
  );
}
