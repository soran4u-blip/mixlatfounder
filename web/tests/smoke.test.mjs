// Smoke tests against a running Mixlat server (default http://localhost:3000, or BASE_URL).
// They need no browser and no extra packages: run `npm run test:smoke` while `npm run dev` or `npm start` is up.
// They check what must never break: pages load in both languages, private pages stay private,
// security headers are sent, and the install/offline files are served.
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const get = (path, init = {}) => fetch(BASE + path, { redirect: "manual", ...init });

const PUBLIC_PAGES = ["", "/search", "/startups", "/events", "/opportunities", "/programs", "/partners", "/investors", "/people", "/news", "/about", "/login", "/register", "/legal/privacy", "/legal/terms"];

for (const lang of ["en", "ar"]) {
  test(`public pages load in ${lang}`, async () => {
    for (const p of PUBLIC_PAGES) {
      const res = await get(`/${lang}${p}`);
      assert.equal(res.status, 200, `/${lang}${p} returned ${res.status}`);
      const html = await res.text();
      assert.match(html, new RegExp(`<html[^>]*lang="${lang}"[^>]*dir="${lang === "ar" ? "rtl" : "ltr"}"`), `/${lang}${p} has the wrong lang/dir`);
    }
  });
}


test("unified search is available in both languages", async () => {
  for (const lang of ["en", "ar"]) {
    const res = await get(`/${lang}/search?q=founder`);
    assert.equal(res.status, 200, `/${lang}/search returned ${res.status}`);
    const html = await res.text();
    assert.match(html, new RegExp(`<html[^>]*lang="${lang}"[^>]*dir="${lang === "ar" ? "rtl" : "ltr"}"`));
  }
});

test("the site root sends visitors to a language", async () => {
  const res = await get("/");
  assert.equal(res.status, 307);
  assert.match(res.headers.get("location") ?? "", /\/(en|ar)$/);
  const ar = await get("/", { headers: { "accept-language": "ar-IQ,ar;q=0.9" } });
  assert.match(ar.headers.get("location") ?? "", /\/ar$/);
});

test("private pages ask signed-out visitors to sign in", async () => {
  for (const p of ["/en/account", "/en/admin", "/ar/account"]) {
    const res = await get(p);
    assert.equal(res.status, 307, `${p} returned ${res.status}`);
    assert.match(res.headers.get("location") ?? "", /\/login\?next=/);
  }
  assert.equal((await get("/api/v1/me/export")).status, 401);
});

test("unknown pages return 404", async () => {
  assert.equal((await get("/en/this-page-does-not-exist")).status, 404);
});

test("sensitive API endpoints reject unauthenticated requests", async () => {
  // Scheduled maintenance must never run without the configured bearer secret.
  assert.equal((await get("/api/v1/cron/reminders", { method: "POST" })).status, 401);

  // Pitch-deck access is intentionally non-disclosing for signed-out visitors.
  assert.equal((await get("/api/v1/deck/not-a-real-token")).status, 404);
  assert.equal((await get("/api/v1/startups/1/deck")).status, 404);

  // Media uploads are restricted to signed-in admins and editors.
  const form = new FormData();
  form.set("lang", "en");
  form.set("alt_en", "Unauthorized upload attempt");
  assert.equal((await get("/api/v1/media", { method: "POST", body: form })).status, 403);
});

test("security headers are sent", async () => {
  const res = await get("/en");
  const h = (k) => res.headers.get(k) ?? "";
  assert.equal(h("x-frame-options"), "DENY");
  assert.match(h("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(h("x-content-type-options"), "nosniff");
  assert.equal(h("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(h("permissions-policy"), /camera=\(self\)/);
  assert.equal(h("x-powered-by"), "");
});

test("health check reports ok", async () => {
  const res = await get("/api/health");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok" });
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("public API returns verified startups only with public fields", async () => {
  const res = await get("/api/v1/startups");
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(Array.isArray(body.data));
  for (const s of body.data) {
    assert.ok(!("owner_id" in s) && !("email" in s), "the feed must not expose private fields");
  }
});

test("install, offline and search files are served", async () => {
  for (const p of ["/robots.txt", "/sitemap.xml", "/sw.js", "/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"]) {
    assert.equal((await get(p)).status, 200, `${p} missing`);
  }
  const manifest = await (await get("/manifest.webmanifest")).json();
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"), "manifest needs a maskable icon");
  const robots = await (await get("/robots.txt")).text();
  assert.match(robots, /Disallow: \/en\/admin/);
});
