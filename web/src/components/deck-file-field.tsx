"use client";

import { useState } from "react";

const MAX = 10 * 1024 * 1024;

/**
 * Native file input (works without JS) with a persistent hint linked via aria-describedby,
 * and an immediate type/size check so a too-large file is caught before it uploads.
 */
export function DeckFileField({ label, hint, tooBig, notPdf, error }: { label: string; hint: string; tooBig: string; notPdf: string; error?: string | null }) {
  const [msg, setMsg] = useState<string | null>(error ?? null);
  return (
    <div>
      <label htmlFor="deck-file" className="label">{label}</label>
      <p id="deck-hint" className="-mt-xs mb-xs text-label-md text-on-surface-subtle">{hint}</p>
      {msg && <p id="deck-error" className="mb-xs text-label-lg text-error" role="alert">{msg}</p>}
      <input
        id="deck-file" name="deck" type="file" accept="application/pdf,.pdf"
        aria-describedby={msg ? "deck-hint deck-error" : "deck-hint"} aria-invalid={msg ? true : undefined}
        className={`field py-sm ${msg ? "border-error" : ""}`}
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          const problem = !f ? null : !/\.pdf$/i.test(f.name) && f.type !== "application/pdf" ? notPdf : f.size > MAX ? tooBig : null;
          e.currentTarget.setCustomValidity(problem ?? "");
          setMsg(problem);
        }}
      />
    </div>
  );
}
