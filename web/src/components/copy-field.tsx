"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Read-only link with a copy button; the label flips to a check so the copy is confirmed. */
export function CopyField({ value, label, copiedLabel }: { value: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const full = typeof window === "undefined" ? value : new URL(value, window.location.origin).toString();
  return (
    <div className="flex flex-col gap-sm sm:flex-row">
      <input readOnly value={full} dir="ltr" aria-label={label} className="field flex-1 font-mono text-label-md" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className="btn-teal"
        onClick={async () => {
          await navigator.clipboard.writeText(full);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2500);
        }}
      >
        {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? copiedLabel : label}
      </button>
      <span role="status" className="sr-only">{copied ? copiedLabel : ""}</span>
    </div>
  );
}
