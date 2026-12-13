import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Building2, CalendarCheck, GraduationCap, FileText, Handshake, Image as ImageIcon, LayoutDashboard, Mail, Megaphone, ScrollText, Sparkles, Users } from "lucide-react";
import { formatNumber, getDictionary, isLocale } from "@/lib/i18n";
import { staffQueue } from "@/lib/data";
import { hasRole, requireRole } from "@/lib/auth";

export const metadata = { robots: { index: false } };

export default async function AdminLayout({ children, params }: LayoutProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireRole(lang, "admin", "organizer", "editor");
  const dict = getDictionary(lang);
  const t = dict.admin;
  const isAdmin = hasRole(user, "admin");
  const queue = staffQueue(user);
  const waiting: Record<string, number> = {
    "/verification": queue.verification, "/opportunities": queue.opportunities, "/events": queue.events,
    "/inquiries": queue.inquiries, "/programs": queue.programs,
  };
  const items = [
    { href: "", text: t.dashboard, Icon: LayoutDashboard, show: true },
    { href: "/verification", text: t.verification, Icon: BadgeCheck, show: isAdmin || hasRole(user, "editor") },
    { href: "/opportunities", text: t.opportunities, Icon: Sparkles, show: isAdmin || hasRole(user, "editor") },
    { href: "/events", text: t.events, Icon: CalendarCheck, show: isAdmin || hasRole(user, "organizer") },
    { href: "/inquiries", text: t.inquiries, Icon: Handshake, show: isAdmin },
    { href: "/partners", text: dict.pdir.adminTitle, Icon: Building2, show: isAdmin },
    { href: "/programs", text: dict.adminPrograms.title, Icon: GraduationCap, show: isAdmin || hasRole(user, "editor") },
    { href: "/announcements", text: dict.announce.title, Icon: Megaphone, show: isAdmin || hasRole(user, "editor") },
    { href: "/pages", text: dict.cms.pages, Icon: FileText, show: isAdmin || hasRole(user, "editor") },
    { href: "/media", text: dict.cms.media, Icon: ImageIcon, show: isAdmin || hasRole(user, "editor") },
    { href: "/outbox", text: dict.mail.outbox, Icon: Mail, show: isAdmin },
    { href: "/users", text: t.users, Icon: Users, show: isAdmin },
    { href: "/audit", text: t.audit, Icon: ScrollText, show: isAdmin },
  ].filter((i) => i.show);

  return (
    <div className="container-page grid gap-lg pt-xl lg:grid-cols-[240px_1fr]">
      <aside className="h-fit min-w-0 rounded-lg bg-panel p-base text-on-surface-muted lg:sticky lg:top-24">
        <p className="px-sm pb-sm font-headline text-title-md text-on-surface">{t.title}</p>
        <nav className="flex gap-xs overflow-x-auto lg:flex-col">
          {items.map(({ href, text, Icon }) => (
            <Link
              key={href}
              href={`/${lang}/admin${href}`}
              className="flex shrink-0 items-center gap-sm rounded-md px-sm py-sm font-headline text-label-lg hover:bg-surface hover:text-on-surface"
            >
              <Icon className="size-4" aria-hidden /> {text}
              {!!waiting[href] && (
                <span className="ms-auto rounded-full bg-vibrant-coral px-2 py-0.5 font-headline text-label-md leading-none text-white tabular-nums">
                  {formatNumber(waiting[href], lang)}<span className="sr-only"> {t.waiting}</span>
                </span>
              )}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
