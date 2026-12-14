import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Uptime check for a monitor (e.g. every minute): 200 when the app and its database answer, 503 when not.
 * Reveals nothing beyond that; no counts, versions or paths.
 */
export function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    db().prepare("SELECT 1").get();
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
