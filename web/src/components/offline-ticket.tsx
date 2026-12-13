"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CheckCircle2, Download, WifiOff } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";

export type CachedTicketPayload = {
  code: string;
  title: string;
  when: string;
  venue: string;
  name: string;
  svg: string;
};

function subscribeOnline(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function subscribeStorage(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener("mixlat-ticket-cache", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("mixlat-ticket-cache", cb);
  };
}

const CACHE_NAME = "mixlat-tickets-v2";

/** Saves this page plus the styles and scripts it uses, so it opens offline from the very first visit. */
async function saveForOffline() {
  if (typeof window === "undefined" || !("caches" in window)) return;
  try {
    const assets = [
      ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).map((l) => l.href),
      ...Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]")).map((s) => s.src),
      ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]')).map((l) => l.href),
    ].filter((u) => u.startsWith(window.location.origin + "/_next/static/"));
    const cache = await caches.open(CACHE_NAME);
    await cache.add(window.location.pathname);
    await Promise.all(assets.map((u) => cache.add(u).catch(() => {})));
  } catch {
    // Storage unavailable (private mode, quota): the ticket still shows online.
  }
}

export function OfflineTicket({ lang, ticket }: { lang: Locale; ticket: CachedTicketPayload }) {
  const t = getDictionary(lang).offline;
  const key = `mixlat_ticket_${ticket.code}`;
  const isOnline = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const isSaved = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return !!window.localStorage.getItem(key);
      } catch {
        return false;
      }
    },
    () => false,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    void saveForOffline();
    try {
      window.localStorage.setItem(key, JSON.stringify(ticket));
      window.dispatchEvent(new Event("mixlat-ticket-cache"));
    } catch {
      // Storage unavailable
    }
  }, [key, ticket]);

  const handleSave = async () => {
    try {
      window.localStorage.setItem(key, JSON.stringify(ticket));
      window.dispatchEvent(new Event("mixlat-ticket-cache"));
      await saveForOffline();
    } catch {
      // Ignore storage/cache errors in restricted browsing modes
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-xs">
      {!isOnline && (
        <p className="flex items-center gap-1.5 rounded-full bg-warning-tint px-3 py-1 text-label-md font-medium text-warning">
          <WifiOff className="size-3.5" aria-hidden /> {t.offlineBanner}
        </p>
      )}
      {isSaved ? (
        <p className="flex items-center gap-1.5 text-label-md text-success">
          <CheckCircle2 className="size-4" aria-hidden /> {t.offlineReady}
        </p>
      ) : (
        <button type="button" onClick={handleSave} className="btn-ghost min-h-9 text-label-md">
          <Download className="size-4" aria-hidden /> {t.saveOffline}
        </button>
      )}
    </div>
  );
}
