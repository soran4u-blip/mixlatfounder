"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Megaphone, X } from "lucide-react";

const key = (id: number) => `mixlat-banner-${id}`;
const noop = () => () => {};

/** Site-wide announcement strip; dismissal is remembered per announcement in this browser. */
export function AnnouncementBanner({ id, title, href, more, dismiss }: { id: number; title: string; href: string; more: string; dismiss: string }) {
  const stored = useSyncExternalStore(noop, () => localStorage.getItem(key(id)) === "1", () => false);
  const [closed, setClosed] = useState(false);
  if (stored || closed) return null;
  return (
    <div className="border-b border-outline bg-panel">
      <div className="container-page flex items-center gap-sm py-sm text-body-md">
        <Megaphone className="size-4 shrink-0 text-coral-text" aria-hidden />
        <p className="flex-1">
          <span className="font-headline">{title}</span>{" "}
          <Link href={href} className="underline underline-offset-4">{more}</Link>
        </p>
        <button
          type="button"
          aria-label={dismiss}
          className="flex size-9 items-center justify-center rounded-full hover:bg-surface"
          onClick={() => {
            localStorage.setItem(key(id), "1");
            setClosed(true);
            // The button disappears with the banner: hand keyboard focus to the main content (VA design system guidance).
            const main = document.getElementById("main");
            if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
