import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck, Bell, Bookmark, Building2, Download, GraduationCap, Landmark, LayoutDashboard, MonitorSmartphone, Plus, Ticket } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { currentSessionHash, requireUser } from "@/lib/auth";
import { deviceLabel } from "@/lib/ua";
import { baghdadNow } from "@/lib/reminders";
import { ApplicationsList, type AppRow } from "@/components/applications-list";
import { cancelRegistrationAction, changePasswordAction, decideIntroAction, decidePartnerIntroAction, deleteAccountAction, leaveTeamAction, markNotificationsReadAction, requestFounderVerificationAction, signOutOthersAction, updateProfileAction, resendVerificationAction } from "@/lib/actions";
import { myStartups, userNotifications } from "@/lib/data";
import { BookmarkButton } from "@/components/bookmark-button";
import { hasRole } from "@/lib/auth";
import { CITIES, ROLES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { EmptyState, Notice, VerificationBadge } from "@/components/ui";
import { Checkbox, Field, Select, TextArea } from "@/components/form-bits";

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountPage({ params, searchParams }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const sp = await searchParams;
  const t = getDictionary(lang);
  const pwError = ["current_password", "weak", "rate"].includes(first(sp.error) ?? "") && first(sp.pwform) !== undefined;
  const error = formMessage(first(sp.error), lang);
  const apps = db()
    .prepare(`SELECT a.id, o.title_en AS opportunity, a.name, a.email, a.phone, a.link, a.message, a.status, a.created_at
             FROM opportunity_applications a JOIN opportunities o ON o.id = a.opportunity_id
             WHERE o.submitted_by = ? OR o.startup_id IN (SELECT id FROM startups WHERE owner_id = ? UNION SELECT startup_id FROM startup_members WHERE user_id = ? AND role = 'manager') ORDER BY a.created_at DESC LIMIT 100`)
    .all(user.id, user.id, user.id) as AppRow[];
  const ownsNative = apps.length > 0 || !!db().prepare("SELECT 1 FROM opportunities WHERE (submitted_by = ? OR startup_id IN (SELECT id FROM startups WHERE owner_id = ? UNION SELECT startup_id FROM startup_members WHERE user_id = ? AND role = 'manager')) AND apply_mode = 'native'").get(user.id, user.id, user.id);
  // What this person applied to (signed in, or earlier with the same email), and what they submitted for review.
  const myApps = db()
    .prepare(`SELECT a.id, a.status, a.created_at, o.id AS opp_id, o.title_en, o.title_ar, o.org_name, o.deadline
             FROM opportunity_applications a JOIN opportunities o ON o.id = a.opportunity_id
             WHERE a.user_id = ? OR a.email = ? ORDER BY a.created_at DESC LIMIT 50`)
    .all(user.id, user.email) as { id: number; status: string; created_at: string; opp_id: number; title_en: string; title_ar: string | null; org_name: string; deadline: string }[];
  const sentIntros = db()
    .prepare(`SELECT i.id, i.status, i.created_at, s.slug, s.name_en, s.name_ar FROM intro_requests i JOIN startups s ON s.id = i.startup_id
              WHERE i.requester_id = ? ORDER BY i.created_at DESC LIMIT 30`)
    .all(user.id) as { id: number; status: string; created_at: string; slug: string; name_en: string; name_ar: string | null }[];
  const mySubs = db()
    .prepare("SELECT id, title_en, title_ar, status, review_note, deadline, created_at FROM opportunities WHERE submitted_by = ? ORDER BY created_at DESC LIMIT 50")
    .all(user.id) as { id: number; title_en: string; title_ar: string | null; status: string; review_note: string | null; deadline: string; created_at: string }[];
  const partnerIntros = db()
    .prepare(`SELECT pi.id, pi.status, pi.note, s.name_en AS startup, q.org_name, q.kind
             FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id
             WHERE s.id IN (SELECT id FROM startups WHERE owner_id = ? UNION SELECT startup_id FROM startup_members WHERE user_id = ? AND role = 'manager') ORDER BY pi.status = 'proposed' DESC, pi.created_at DESC`)
    .all(user.id, user.id) as { id: number; status: string; note: string | null; startup: string; org_name: string; kind: string }[];
  const fv = db().prepare("SELECT founder_verification AS status, founder_evidence AS evidence, founder_note AS note FROM users WHERE id = ?")
    .get(user.id) as { status: string; evidence: string | null; note: string | null };
  const startups = myStartups(user.id);
  const isFounder = hasRole(user, "founder") || startups.some((s) => s.my_role !== "member");
  const hasMentorWorkspace = hasRole(user, "mentor", "admin") || !!db().prepare("SELECT 1 FROM mentors WHERE user_id = ?").get(user.id);
  const hasInvestorPortal = hasRole(user, "investor", "admin");
  const notifications = userNotifications(user.id, 15);
  const savedStartups = db().prepare("SELECT s.id, s.slug, s.name_en, s.name_ar FROM user_bookmarks b JOIN startups s ON s.id = b.target_id WHERE b.user_id = ? AND b.target_type = 'startup' ORDER BY b.created_at DESC").all(user.id) as { id: number; slug: string; name_en: string; name_ar: string | null }[];
  const savedEvents = db().prepare("SELECT e.id, e.slug, e.title_en, e.title_ar, e.starts_at FROM user_bookmarks b JOIN events e ON e.id = b.target_id WHERE b.user_id = ? AND b.target_type = 'event' ORDER BY b.created_at DESC").all(user.id) as { id: number; slug: string; title_en: string; title_ar: string | null; starts_at: string }[];
  const savedOpps = db().prepare("SELECT o.id, o.title_en, o.title_ar, o.org_name, o.deadline FROM user_bookmarks b JOIN opportunities o ON o.id = b.target_id WHERE b.user_id = ? AND b.target_type = 'opportunity' ORDER BY b.created_at DESC").all(user.id) as { id: number; title_en: string; title_ar: string | null; org_name: string; deadline: string }[];
  const totalSaved = savedStartups.length + savedEvents.length + savedOpps.length;
  const hasPartnerWorkspace = user.roles.includes("partner") && !!db().prepare("SELECT 1 FROM partner_members pm JOIN partners p ON p.id = pm.partner_id WHERE pm.user_id = ?").get(user.id);
  const current = await currentSessionHash();
  const sessions = db()
    .prepare("SELECT token_hash, created_at, user_agent FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC")
    .all(user.id, new Date().toISOString()) as { token_hash: string; created_at: string; user_agent: string | null }[];
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/account`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  const tickets = db()
    .prepare(
      `SELECT r.ticket_code, r.checked_in_at, e.title_en, e.title_ar, e.starts_at, e.status FROM event_registrations r
       JOIN events e ON e.id = r.event_id WHERE r.user_id = ? ORDER BY e.starts_at DESC`,
    )
    .all(user.id) as { ticket_code: string; checked_in_at: string | null; title_en: string; title_ar: string | null; starts_at: string; status: string }[];
  const nowBaghdad = baghdadNow();
  const intros = db()
    .prepare(
      `SELECT i.id, i.message, i.status, i.created_at, u.name AS requester, u.email AS requester_email, s.name_en, s.name_ar
       FROM intro_requests i JOIN startups s ON s.id = i.startup_id JOIN users u ON u.id = i.requester_id
       WHERE s.id IN (SELECT id FROM startups WHERE owner_id = ? UNION SELECT startup_id FROM startup_members WHERE user_id = ? AND role = 'manager') ORDER BY i.created_at DESC LIMIT 20`,
    )
    .all(user.id, user.id) as { id: number; message: string; status: string; created_at: string; requester: string; requester_email: string; name_en: string; name_ar: string | null }[];

  return (
    <div className="container-page pt-xl">
      <div className="flex flex-wrap items-end justify-between gap-base pb-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-deep-teal">{t.account.title}</h1>
          <p className="text-body-md text-on-surface-subtle">
            {t.account.roles}: {user.roles.map((r) => label(ROLES, r, lang)).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-sm">
          {isFounder && <Link href={`/${lang}/account/founder`} className="btn-primary"><LayoutDashboard className="size-4" aria-hidden />{t.founderWorkspace.title}</Link>}
          {hasPartnerWorkspace && <Link href={`/${lang}/account/partner`} className="btn-ghost"><Building2 className="size-4" aria-hidden />{t.partnerWorkspace.title}</Link>}
          {hasMentorWorkspace && <Link href={`/${lang}/account/mentor`} className="btn-ghost"><GraduationCap className="size-4" aria-hidden />{t.mentorWorkspace.title}</Link>}
          {hasInvestorPortal ? <Link href={`/${lang}/account/investor`} className="btn-ghost"><Landmark className="size-4" aria-hidden />{t.investors.openPortal}</Link> : <Link href={`/${lang}/investors`} className="btn-ghost"><Landmark className="size-4" aria-hidden />{t.investors.nav}</Link>}
        </div>
      </div>
      {first(sp.welcome) && <div className="mb-base"><Notice kind="success">{t.home.founderBody}</Notice></div>}
      {first(sp.verified) && <div className="mb-base"><Notice kind="success">{t.mail.verifyDone}</Notice></div>}
      {!user.email_verified_at && (
        <div className="mb-base flex flex-col gap-sm rounded-lg border border-warning bg-surface p-base sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-headline text-title-md">{t.mail.verifyTitle}</p>
            <p className="text-body-md text-on-surface-muted">{t.mail.verifyBanner.replace("{email}", user.email)} {t.mail.verifyWhy}</p>
            {first(sp.verify) === "sent" && <p role="status" className="mt-xs text-body-md text-success">{t.mail.verifySent}</p>}
          </div>
          <form action={resendVerificationAction}>
            <input type="hidden" name="lang" value={lang} />
            <button className="btn-ghost min-h-9">{t.mail.verifyResend}</button>
          </form>
        </div>
      )}
      {first(sp.signedout) && <div className="mb-base"><Notice kind="success">{t.security.signedOutOthers}</Notice></div>}
      {first(sp.saved) && <div className="mb-base"><Notice kind="success">{t.account.saved}</Notice></div>}
      {first(sp.left) && <div className="mb-base"><Notice kind="success">{t.invite.left}</Notice></div>}
      {first(sp.unregistered) && <div className="mb-base"><Notice kind="success">{t.eventEdit.unregistered}</Notice></div>}
      {error && !pwError && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}

      <div className="grid gap-lg lg:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-lg">
          <section className="card">
            <h2 className="section-title">{t.account.profile}</h2>
            <form key={draft?.token} action={updateProfileAction} className="mt-base grid gap-base sm:grid-cols-2">
              <input type="hidden" name="lang" value={lang} />
              <Field label={t.common.name} name="name" required defaultValue={d.name ?? user.name} />
              <Field label={t.account.headline} name="headline" defaultValue={d.headline ?? user.headline} />
              <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={d.city ?? user.city} includeEmpty />
              <Field label={`${t.common.phone} (${t.common.optional})`} name="phone" type="tel" defaultValue={d.phone ?? user.phone} dir="ltr" />
              <div className="sm:col-span-2"><TextArea label={t.account.bio} name="bio" defaultValue={d.bio ?? user.bio} rows={3} /></div>
              <Field label={t.people.skillsLabel} name="skills" defaultValue={d.skills ?? user.skills} hint={t.people.skillsHint} />
              <Field label={t.people.cvLabel} name="cv_url" type="url" defaultValue={d.cv_url ?? user.cv_url} placeholder="https://" dir="ltr" />
              <div className="sm:col-span-2"><Checkbox name="open_to_work" label={t.people.openToWorkLabel} defaultChecked={d.open_to_work ? d.open_to_work === "on" : !!user.open_to_work} /></div>
              <Select
                label={t.account.visibility} name="visibility" lang={lang} defaultValue={d.visibility ?? user.visibility}
                options={{ public: { en: t.account.public, ar: t.account.public }, members: { en: t.account.members, ar: t.account.members }, private: { en: t.account.private, ar: t.account.private } }}
              />
              <div className="flex items-end"><button className="btn-teal">{t.common.save}</button></div>
            </form>
            <p className="mt-sm text-label-md text-on-surface-subtle" dir="ltr">{user.email}</p>
          </section>

          <section className="card">
            <div className="flex items-center justify-between gap-base">
              <h2 className="section-title">{t.account.myStartups}</h2>
              <Link href={`/${lang}/account/startups/new`} className="btn-primary"><Plus className="size-4" aria-hidden /> {t.account.addStartup}</Link>
            </div>
            {startups.length ? (
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {startups.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-sm py-md">
                    <span className="min-w-0">
                      <Link href={`/${lang}/startups/${s.slug}`} className="font-headline text-title-md hover:underline">{pick(s, "name", lang)}</Link>
                      <span className="block text-label-md text-on-surface-subtle">
                        {s.my_role === "owner" ? t.invite.owned : `${t.invite.joinedTeam}${s.my_title ? ` · ${s.my_title}` : ""} · ${s.my_role === "manager" ? t.invite.manager : t.invite.member}`}
                      </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-sm">
                      <VerificationBadge status={s.verification} lang={lang} />
                      {s.my_role !== "member" && <Link href={`/${lang}/account/startups/${s.id}`} className="btn-ghost">{t.startupForm.editTitle}</Link>}
                      {s.my_role !== "owner" && (
                        <form action={leaveTeamAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="startup_id" value={s.id} />
                          <button className="btn-ghost text-error" title={t.invite.leaveConfirm}>{t.invite.leave}</button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState>{t.account.noStartups}</EmptyState></div>
            )}
          </section>


          <section id="notifications" className="card scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <h2 className="section-title flex items-center gap-sm"><Bell className="size-5 text-coral-text" aria-hidden />{t.bookmarks.notificationsTitle}</h2>
              {notifications.some((n) => !n.read_at) && (
                <form action={markNotificationsReadAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <button className="btn-ghost min-h-9">{t.bookmarks.markAllRead}</button>
                </form>
              )}
            </div>
            {notifications.length ? (
              <ul className="mt-base flex flex-col gap-sm">
                {notifications.map((n) => (
                  <li key={n.id} className={`rounded-md border p-md ${n.read_at ? "border-outline opacity-75" : "border-coral-border bg-coral-tint/25"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-sm">
                      <div className="min-w-0 flex-1">
                        {n.href ? (
                          <Link href={n.href} className="font-headline text-label-lg hover:underline">{pick(n, "title", lang)}</Link>
                        ) : (
                          <p className="font-headline text-label-lg">{pick(n, "title", lang)}</p>
                        )}
                        {pick(n, "body", lang) && <p className="mt-xs text-body-md text-on-surface-muted">{pick(n, "body", lang)}</p>}
                        <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(n.created_at, lang)}</p>
                      </div>
                      {!n.read_at && (
                        <form action={markNotificationsReadAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="id" value={n.id} />
                          <button className="btn-ghost min-h-8 px-sm text-label-md">{t.bookmarks.markRead}</button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState>{t.bookmarks.notificationsEmpty}</EmptyState></div>
            )}
          </section>

          <section id="saved" className="card scroll-mt-24">
            <h2 className="section-title flex items-center gap-sm"><Bookmark className="size-5 text-coral-text" aria-hidden />{t.bookmarks.savedTitle}</h2>
            {totalSaved ? (
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {savedStartups.map((s) => (
                  <li key={`st-${s.id}`} className="flex items-center justify-between gap-sm py-md">
                    <Link href={`/${lang}/startups/${s.slug}`} className="font-headline text-label-lg hover:underline">{pick(s, "name", lang)}</Link>
                    <BookmarkButton compact lang={lang} targetType="startup" targetId={s.id} bookmarked backTo={`/${lang}/account#saved`} signedIn />
                  </li>
                ))}
                {savedEvents.map((e) => (
                  <li key={`ev-${e.id}`} className="flex items-center justify-between gap-sm py-md">
                    <div>
                      <Link href={`/${lang}/events/${e.slug}`} className="font-headline text-label-lg hover:underline">{pick(e, "title", lang)}</Link>
                      <p className="text-label-md text-on-surface-subtle">{formatDate(e.starts_at, lang)}</p>
                    </div>
                    <BookmarkButton compact lang={lang} targetType="event" targetId={e.id} bookmarked backTo={`/${lang}/account#saved`} signedIn />
                  </li>
                ))}
                {savedOpps.map((o) => (
                  <li key={`op-${o.id}`} className="flex items-center justify-between gap-sm py-md">
                    <div>
                      <Link href={`/${lang}/opportunities`} className="font-headline text-label-lg hover:underline">{pick(o, "title", lang)}</Link>
                      <p className="text-label-md text-on-surface-subtle">{o.org_name} · {formatDate(o.deadline, lang)}</p>
                    </div>
                    <BookmarkButton compact lang={lang} targetType="opportunity" targetId={o.id} bookmarked backTo={`/${lang}/account#saved`} signedIn />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState>{t.bookmarks.savedEmpty}</EmptyState></div>
            )}
          </section>

          <section id="intro-inbox" className="card scroll-mt-24">
            <h2 className="section-title">{t.account.intros}</h2>
            {intros.length ? (
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {intros.map((i) => (
                  <li key={i.id} className="py-md">
                    <p className="font-headline text-label-lg">{i.requester} → {pick(i, "name", lang)}</p>
                    <p className="mt-xs text-body-md text-on-surface-muted">{i.message}</p>
                    {i.status === "pending" ? (
                      <form action={decideIntroAction} className="mt-sm flex gap-sm">
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="id" value={i.id} />
                        <button name="decision" value="accept" className="btn-teal">{t.account.accept}</button>
                        <button name="decision" value="decline" className="btn-ghost">{t.account.decline}</button>
                      </form>
                    ) : (
                      <p className="mt-sm text-label-md text-on-surface-subtle">
                        {statusLabel(i.status, lang)}{i.status === "accepted" && <> · <a href={`mailto:${i.requester_email}`} className="underline" dir="ltr">{i.requester_email}</a></>}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState>{t.account.noIntros}</EmptyState></div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-lg">
          <section className="card">
            <h2 className="section-title">{t.account.tickets}</h2>
            {tickets.length ? (
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {tickets.map((k) => (
                  <li key={k.ticket_code} className="flex flex-wrap items-center gap-sm py-md">
                    <Link href={`/${lang}/tickets/${k.ticket_code}`} className="flex min-w-0 flex-1 items-center gap-md">
                      <Ticket className="size-5 text-coral-text" aria-hidden />
                      <span className="flex-1">
                        <span className="block font-headline text-label-lg">{pick(k, "title", lang)}</span>
                        <span className="text-label-md text-on-surface-subtle">
                          {formatDate(k.starts_at, lang)}{k.status === "cancelled" && <> · <span className="text-error">{statusLabel("cancelled", lang)}</span></>}
                        </span>
                      </span>
                    </Link>
                    {k.status === "published" && !k.checked_in_at && k.starts_at.slice(0, 16) > nowBaghdad && (
                      <form action={cancelRegistrationAction}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="code" value={k.ticket_code} />
                        <input type="hidden" name="back" value={`/${lang}/account`} />
                        <button className="btn-ghost min-h-9 text-label-md">{t.eventEdit.unregister}</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState action={<Link href={`/${lang}/events`} className="btn-primary">{t.home.boardEvents}</Link>}>{t.account.noTickets}</EmptyState></div>
            )}
          </section>

          {partnerIntros.length > 0 && (
            <section id="partner-inbox" className="card scroll-mt-24">
              <h2 className="section-title flex items-center gap-sm"><Building2 className="size-5" aria-hidden />{t.pintro.mine}</h2>
              <ul className="mt-base flex flex-col gap-sm">
                {partnerIntros.map((i) => (
                  <li key={i.id} className={`rounded-md border p-md ${i.status === "proposed" ? "border-coral-text bg-coral-tint/40" : "border-outline"}`}>
                    <p className="font-headline text-label-lg">{t.pintro.from}: {i.org_name} {lang === "ar" ? "←" : "→"} {i.startup}</p>
                    {i.note && <p className="mt-xs whitespace-pre-line text-body-md text-on-surface-muted">{i.note}</p>}
                    {i.status === "proposed" ? (
                      <form action={decidePartnerIntroAction} className="mt-sm flex flex-col gap-sm">
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="id" value={i.id} />
                        <p className="text-label-md text-on-surface-subtle">{t.pintro.explain}</p>
                        <div className="flex flex-wrap gap-sm">
                          <button name="decision" value="accept" className="btn-primary min-h-9">{t.pintro.accept}</button>
                          <button name="decision" value="decline" className="btn-ghost min-h-9">{t.pintro.decline}</button>
                        </div>
                      </form>
                    ) : (
                      <span className="mt-xs inline-block chip">{({ accepted: t.pintro.accepted, declined: t.pintro.declined, introduced: t.pintro.introduced, closed: t.pintro.closed } as Record<string, string>)[i.status] ?? i.status}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isFounder && (
            <section id="founder" className="card scroll-mt-24">
              <h2 className="section-title flex items-center gap-sm"><BadgeCheck className="size-5" aria-hidden />{t.fver.title}</h2>
              {fv.status === "verified" ? (
                <p className="mt-sm"><span className="chip text-success"><BadgeCheck className="size-4" aria-hidden /> {t.fver.verified}</span></p>
              ) : fv.status === "pending" ? (
                <div className="mt-sm flex flex-col gap-xs">
                  <span className="chip self-start">{t.fver.pending}</span>
                  <p className="text-body-md text-on-surface-muted">{fv.evidence}</p>
                </div>
              ) : (
                <form action={requestFounderVerificationAction} className="mt-sm flex flex-col gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <p className="text-body-md text-on-surface-muted">{t.fver.explain}</p>
                  {fv.status === "rejected" && <Notice kind="warning">{t.fver.rejected}{fv.note ? ` — ${fv.note}` : ""}</Notice>}
                  <TextArea label={t.fver.evidence} name="evidence" required rows={3} defaultValue={d.evidence ?? fv.evidence ?? undefined} />
                  <button className="btn-primary self-start">{fv.status === "rejected" ? t.fver.resubmit : t.fver.request}</button>
                </form>
              )}
            </section>
          )}

          <section id="my-applications" className="card scroll-mt-24">
            <h2 className="section-title">{t.opportunities.myApps}</h2>
            {myApps.length ? (
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {myApps.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-sm py-md">
                    <span className="min-w-0">
                      <Link href={`/${lang}/opportunities/${a.opp_id}`} className="font-headline text-label-lg hover:underline">{pick(a, "title", lang)}</Link>
                      <span className="block text-label-md text-on-surface-subtle">{a.org_name} · {t.opportunities.appliedOn} {formatDate(a.created_at, lang)}</span>
                    </span>
                    <span className="chip">{statusLabel(a.status === "new" ? "applied" : a.status, lang)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-sm text-body-md text-on-surface-subtle">
                {t.opportunities.noApps} <Link href={`/${lang}/opportunities`} className="underline">{t.opportunities.all}</Link>
              </p>
            )}
          </section>

          {sentIntros.length > 0 && (
            <section id="sent-intros" className="card scroll-mt-24">
              <h2 className="section-title">{t.account.sentIntros}</h2>
              <p className="mt-xs text-label-md text-on-surface-subtle">{t.account.sentIntrosNote}</p>
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {sentIntros.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-sm py-md">
                    <span className="min-w-0">
                      <Link href={`/${lang}/startups/${i.slug}`} className="font-headline text-label-lg hover:underline">{pick(i, "name", lang)}</Link>
                      <span className="block text-label-md text-on-surface-subtle">{formatDate(i.created_at, lang)}</span>
                    </span>
                    <span className="chip">{statusLabel(i.status, lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {mySubs.length > 0 && (
            <section id="submissions" className="card scroll-mt-24">
              <h2 className="section-title">{t.opportunities.mySubs}</h2>
              <ul className="mt-base flex flex-col divide-y divide-outline">
                {mySubs.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-sm py-md">
                    <span className="min-w-0">
                      <Link href={`/${lang}/opportunities/${o.id}`} className="font-headline text-label-lg hover:underline">{pick(o, "title", lang)}</Link>
                      <span className="block text-label-md text-on-surface-subtle">{t.common.deadline}: {formatDate(o.deadline, lang)}</span>
                      {o.review_note && o.status !== "published" && (
                        <span className="block text-label-md text-on-surface-muted">{t.opportunities.reason}: {o.review_note}</span>
                      )}
                    </span>
                    <span className="chip">{statusLabel(o.status, lang)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {ownsNative && (
            <section id="applications" className="card scroll-mt-24">
              <h2 className="section-title">{t.apply.my}</h2>
              <div className="mt-base"><ApplicationsList rows={apps} lang={lang} backTo={`/${lang}/account`} /></div>
            </section>
          )}

          <section id="change-password" className="card scroll-mt-24">
            <h2 className="section-title">{t.security.changeTitle}</h2>
            <p className="mt-xs text-body-md text-on-surface-muted">{t.security.changeNote}</p>
            {first(sp.pwchanged) && <div className="mt-base"><Notice kind="success">{t.security.changed}</Notice></div>}
            {pwError && error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
            <form action={changePasswordAction} className="mt-base flex max-w-[28rem] flex-col gap-base">
              <input type="hidden" name="lang" value={lang} />
              {/* Lets password managers attach the new password to the right account. */}
              <input type="email" name="username" value={user.email} autoComplete="username" readOnly hidden />
              <Field label={t.security.currentPassword} name="current_password" type="password" required autoComplete="current-password" dir="ltr" />
              <Field label={t.security.newPassword} name="password" type="password" required autoComplete="new-password" hint={t.auth.weak} dir="ltr" />
              <button className="btn-primary self-start">{t.security.changeBtn}</button>
            </form>
          </section>

          <section className="card">
            <h2 className="section-title">{t.security.devices}</h2>
            <ul className="mt-base flex flex-col divide-y divide-outline">
              {sessions.map((s) => (
                <li key={s.token_hash} className="flex items-center gap-md py-md">
                  <MonitorSmartphone className="size-5 text-on-surface-subtle" aria-hidden />
                  <span className="flex-1">
                    <span className="block font-headline text-label-lg">{deviceLabel(s.user_agent) ?? t.security.unknownDevice}</span>
                    <span className="text-label-md text-on-surface-subtle">{t.security.since}: {formatDate(s.created_at, lang)}</span>
                  </span>
                  {s.token_hash === current && <span className="chip">{t.security.thisDevice}</span>}
                </li>
              ))}
            </ul>
            {sessions.length > 1 && (
              <form action={signOutOthersAction} className="mt-sm">
                <input type="hidden" name="lang" value={lang} />
                <button className="btn-ghost">{t.security.signOutOthers}</button>
              </form>
            )}
          </section>

          <section className="card">
            <h2 className="section-title">{t.account.privacy}</h2>
            <p className="mt-sm text-body-md text-on-surface-muted">{t.account.exportNote}</p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download from an API route, not a page */}
            <a href="/api/v1/me/export" className="btn-ghost mt-sm"><Download className="size-4" aria-hidden /> {t.account.export}</a>
            <hr className="my-lg border-outline" />
            <h3 className="font-headline text-title-md text-error">{t.account.deleteTitle}</h3>
            <p className="mt-xs text-body-md text-on-surface-muted">{t.account.deleteNote}</p>
            <form action={deleteAccountAction} className="mt-sm flex flex-col gap-sm sm:flex-row">
              <input type="hidden" name="lang" value={lang} />
              <input name="confirm" aria-label="DELETE" placeholder="DELETE" className="field sm:max-w-[10rem]" dir="ltr" autoComplete="off" />
              <button className="btn border border-error text-error hover:bg-error-tint">{t.account.deleteBtn}</button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
