"use client";

import { useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";

/**
 * Filters stay visible in a sidebar on desktop and collapse behind a button on phones,
 * so results are not pushed below the fold (NN/g mobile faceted search, Shopify, Baymard).
 * Rendered open; closed on mount when the screen is narrow.
 */
export function FilterPanel({ title, activeCount, children }: { title: string; activeCount: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current && window.matchMedia("(max-width: 1023px)").matches) ref.current.open = false;
  }, []);
  return (
    <details ref={ref} open className="group card lg:sticky lg:top-24">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-sm font-headline text-title-md text-deep-teal lg:pointer-events-none">
        <span className="flex items-center gap-sm">
          <SlidersHorizontal className="size-4" aria-hidden /> {title}
          {activeCount > 0 && (
            <span className="rounded-full bg-vibrant-coral px-sm text-label-md text-white tabular-nums">{activeCount}</span>
          )}
        </span>
        <span aria-hidden className="text-on-surface-subtle transition-transform group-open:rotate-180 lg:hidden">▾</span>
      </summary>
      <div className="mt-base">{children}</div>
    </details>
  );
}
