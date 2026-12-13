"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type NavLink = { href: string; text: string };

/**
 * Main navigation with a "you are here" state (NN/g, WCAG technique G128):
 * a visual marker that is not colour alone, plus aria-current for screen readers.
 */
export function NavLinks({ links, variant }: { links: NavLink[]; variant: "desktop" | "mobile" }) {
  const path = usePathname();
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);
  const mobileRef = useRef<HTMLElement>(null);

  // The mobile row scrolls sideways; keep the current section in view so "you are here" is never cut off.
  useEffect(() => {
    mobileRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);

  if (variant === "mobile") {
    return (
      <nav
        ref={mobileRef}
        aria-label="Main"
        // Bleed into the page padding and fade both edges, so a cut-off item reads as "scroll for more" (NN/g).
        className="-mx-base flex gap-xs overflow-x-auto scroll-px-base px-base pb-sm [mask-image:linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] [scrollbar-width:none] lg:hidden"
      >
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
