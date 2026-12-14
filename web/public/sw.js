// Makes Mixlat installable and keeps event tickets usable at the door without signal.
// Other pages always come from the network; without one, a small offline page explains what happened.
// The ticket page saves itself, its styles and scripts into this cache on the first visit (see offline-ticket.tsx),
// so it opens offline even before this worker controlled the first page load.
const CACHE_NAME = "mixlat-tickets-v2"; // shared with offline-ticket.tsx: keep the two in step
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("mixlat-tickets-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Network first; when the network fails, the saved copy. Successful answers refresh the saved copy. */
function networkThenCache(event, store) {
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok && store) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || Response.error())),
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/^\/(en|ar)\/tickets\/[A-Za-z0-9]{6,32}$/.test(url.pathname)) return networkThenCache(event, true);
  // Styles and scripts: only fall back to copies the ticket page saved; don't grow the cache with every asset.
  if (url.pathname.startsWith("/_next/static/")) return networkThenCache(event, false);
  // Any other page: the network, or the offline page when there is none.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL).then((hit) => hit || Response.error())));
  }
});
