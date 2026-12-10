import { listStartups } from "@/lib/data";

/** Public, read-only directory feed: verified startups, public fields only. */
export async function GET() {
  const rows = listStartups({ verified: true }).map((s) => ({
    slug: s.slug, name_en: s.name_en, name_ar: s.name_ar, tagline_en: s.tagline_en, tagline_ar: s.tagline_ar,
    sector: s.sector, city: s.city, stage: s.stage, team_size: s.team_size, website: s.website, founded_year: s.founded_year,
  }));
  return Response.json({ data: rows, count: rows.length }, { headers: { "cache-control": "public, max-age=300" } });
}
