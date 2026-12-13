import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Every public page in both languages, each pointing at its other-language twin (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const entry = (path: string, lastModified?: string, priority = 0.6): MetadataRoute.Sitemap[number][] =>
    (["en", "ar"] as const).map((lang) => ({
      url: `${SITE_URL}/${lang}${path}`,
      lastModified: lastModified ? new Date(lastModified) : undefined,
      priority,
      alternates: { languages: { en: `${SITE_URL}/en${path}`, ar: `${SITE_URL}/ar${path}` } },
    }));
  const statics = ["", "/startups", "/events", "/opportunities", "/programs", "/partners", "/investors", "/people", "/about", "/news", "/legal/privacy", "/legal/terms"];
  const startups = db()
    .prepare("SELECT slug, created_at FROM startups WHERE verification IN ('verified','self_reported','pending')")
    .all() as { slug: string; created_at: string }[];
  const partners = db().prepare("SELECT slug, created_at FROM partners WHERE status = 'published' AND logo_consent = 1").all() as { slug: string; created_at: string }[];
  const events = db().prepare("SELECT slug, starts_at FROM events WHERE status = 'published'").all() as { slug: string; starts_at: string }[];
  const opps = db().prepare("SELECT id, created_at FROM opportunities WHERE status = 'published' AND deadline >= date('now')").all() as { id: number; created_at: string }[];
  const people = db().prepare("SELECT id FROM users WHERE visibility = 'public'").all() as { id: number }[];
  return [
    ...statics.flatMap((p) => entry(p, undefined, p === "" ? 1 : 0.8)),
    ...startups.flatMap((s) => entry(`/startups/${s.slug}`, s.created_at)),
    ...events.flatMap((e) => entry(`/events/${e.slug}`)),
    ...opps.flatMap((o) => entry(`/opportunities/${o.id}`, o.created_at, 0.5)),
    ...partners.flatMap((p) => entry(`/partners/${p.slug}`, p.created_at)),
    ...people.flatMap((u) => entry(`/people/${u.id}`, undefined, 0.4)),
  ];
}
