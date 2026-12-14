"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";


const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const TOLAN_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Page-wide motion, modelled on tolans.com: sections rise in as they scroll into view and the
 * header gains its hairline once the page moves. Content is visible without JS, and with
 * prefers-reduced-motion nothing moves (WCAG 2.3.3, technique C39).
 */
export function MotionRoot() {
  useEffect(() => {
    const root = document.documentElement;
    (window as unknown as { __motionReady?: boolean }).__motionReady = true;
    const onScroll = () => root.classList.toggle("scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    if (!root.classList.contains("motion")) return () => window.removeEventListener("scroll", onScroll);

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const watch = () => document.querySelectorAll("[data-reveal]:not(.is-in)").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.getElementById("main") ?? document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}

/** Runs before first paint: opt in to reveal styles, with a safety net if the JS bundle never loads. */
export const motionBootScript = `(function(){var d=document.documentElement;if(!window.matchMedia||matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add('motion');setTimeout(function(){if(!window.__motionReady)d.classList.remove('motion')},4000)})();`;

/** Stat number that counts up once when it scrolls into view; screen readers get the final value only. */
export function CountUp({ value, locale }: { value: number; locale: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || value < 2) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 900);
          setShown(Math.round(value * (1 - (1 - p) ** 3)));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  const fmt = new Intl.NumberFormat(locale);
  return (
    <>
      <span ref={ref} aria-hidden>{fmt.format(shown)}</span>
      <span className="sr-only">{fmt.format(value)}</span>
    </>
  );
}

export function TolanReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  // Static on purpose: per-section fade-ins read as decoration, and branching on reduced motion
  // during render caused hydration mismatches. `delay` is kept so existing callers still compile.
  void delay;
  return <div className={className}>{children}</div>;
}

/**
 * Card shell. Deliberately static: a hover lift and glow on every card is noise, and branching on
 * reduced motion during render made the server and browser HTML differ (hydration errors).
 * The border darkens on hover through the className passed in.
 */
export function MagneticSurface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div className="relative flex h-full flex-col">{children}</div>
    </div>
  );
}
