"use client";

import { useEffect, useRef } from "react";

/**
 * A <details> drop-down menu that also closes on Escape (focus returns to the button), on a click outside,
 * and after a link inside it is chosen. Works as a plain <details> without JavaScript.
 */
export function MenuDetails({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const close = () => { el.open = false; };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && el.open) {
        close();
        el.querySelector("summary")?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => { if (el.open && !el.contains(e.target as Node)) close(); };
    const onClick = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("a")) close(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    el.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      el.removeEventListener("click", onClick);
    };
  }, []);
  return <details ref={ref} className={className}>{children}</details>;
}
