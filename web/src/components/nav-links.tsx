"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLink = { href: string; text: string };

/**
 * Main navigation with a "you are here" state (NN/g, WCAG technique G128):
 * a visual marker that is not colour alone, plus aria-current for screen readers.
 */
export function NavLinks({ links, variant }: { links: NavLink[]; variant: "desktop" | "mobile" }) {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);

  if (variant === "mobile") {
    return (
      <nav aria-label="Main" className="flex gap-xs overflow-x-auto pb-sm [scrollbar-width:none] lg:hidden">
        {links.map((l) => {
          const active = isActive(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-9 shrink-0 items-center rounded-full px-md font-headline text-label-lg transition-colors ${
                active ? "bg-deep-teal text-white" : "bg-surface-subtle text-on-surface-muted hover:text-deep-teal"
              }`}
            >
              {l.text}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Main" className="hidden self-stretch gap-lg lg:flex">
      {links.map((l) => {
        const active = isActive(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center border-b-2 font-headline text-label-lg transition-colors ${
              active ? "border-vibrant-coral text-deep-teal" : "border-transparent text-on-surface-muted hover:text-deep-teal"
            }`}
          >
            {l.text}
          </Link>
        );
      })}
    </nav>
  );
}
