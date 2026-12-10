"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Native share sheet where the browser has one; otherwise copy the link and confirm (web.dev share pattern). */
export function ShareButton({ title, label, copiedLabel }: { title: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // user closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(label, url);
    }
  }
  return (
    <>
      <button type="button" onClick={share} className="btn-ghost">
        {copied ? <Check className="size-4 text-success" aria-hidden /> : <Share2 className="size-4" aria-hidden />}
        {copied ? copiedLabel : label}
      </button>
      <span role="status" className="sr-only">{copied ? copiedLabel : ""}</span>
    </>
  );
}
