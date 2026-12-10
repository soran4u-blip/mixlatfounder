import { timingSafeEqual } from "node:crypto";
import { eventsStartingSoon, sendEventReminders } from "@/lib/reminders";
import { audit } from "@/lib/auth";
import { archiveExpiredOpportunities } from "@/lib/data";

/**
 * Scheduled reminders: call daily with header "Authorization: Bearer <CRON_SECRET>".
 * Sends to opted-in registrants of events starting in the next 24 hours; each person is reminded once.
 * Also archives opportunities whose deadline has passed.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return new Response("Unauthorized", { status: 401 });
  let sent = 0;
  for (const id of eventsStartingSoon(24)) sent += await sendEventReminders(id);
  audit(null, "event.reminders_cron", "event", null, String(sent));
  const archived = archiveExpiredOpportunities(true);
  return Response.json({ sent, archived });
}
