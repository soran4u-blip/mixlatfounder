import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

export const TOLAN_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function TolanReveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  void delay;
  return <div className={className}>{children}</div>;
}

export function CountUp({ value, locale }: { value: number; locale: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || value < 2) {
      setShown(value);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 850);
          setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, reduced]);

  const fmt = new Intl.NumberFormat(locale);
  return (
    <>
      <span ref={ref} aria-hidden="true">
        {fmt.format(shown)}
      </span>
      <span className="sr-only">{fmt.format(value)}</span>
    </>
  );
}

/**
 * Static card shell matching main repo design: subtle border darkening on hover
 * without lift jitter or mouse-following radial glow.
 */
export function MagneticSurface({
  children,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div onClick={onClick} className={`relative overflow-hidden ${className}`}>
      <div className="relative flex h-full flex-col">{children}</div>
    </div>
  );
}
