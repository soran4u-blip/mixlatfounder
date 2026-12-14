import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { ArrowLeft, ArrowRight, FileText, UserPlus } from "lucide-react";
import { DeckFileField } from "@/components/deck-file-field";
import { ImageUploadField } from "@/components/image-upload-field";
import { formatDate, getDictionary, isLocale, pick, statusLabel } from "@/lib/i18n";
import { hasRole, requireUser } from "@/lib/auth";
import { canManageStartup, getStartupById, myStartups, startupReadinessItems, startupTeam, startupUpdates } from "@/lib/data";
import { createDeckLinkAction, createInviteAction, decideDeckAccessAction, deleteStartupUpdateAction, publishStartupUpdateAction, removeMemberAction, revokeDeckLinkAction, revokeInviteAction, setMemberRoleAction } from "@/lib/actions";
import { CopyField } from "@/components/copy-field";
import { Field, TextArea } from "@/components/form-bits";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { EmptyState, Notice, PageHeader, VerificationBadge, StartupLogo } from "@/components/ui";
import { SITE_URL } from "@/lib/site";
import { READINESS_ITEM_IDS } from "@/lib/programs";
import { StartupForm } from "@/components/startup-form";

export const metadata: Metadata = { robots: { index: false } };

export default async function EditStartupPage({ params, searchParams }: PageProps<"/[lang]/account/startups/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const s = getStartupById(Number(id));
  if (!s || !canManageStartup(user, s)) notFound();
  const isOwner = s.owner_id === user.id || hasRole(user, "admin");
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Deck errors are shown next to the file field, not at the top of the page.
  const deckError = first(sp.error)?.startsWith("deck_") ? error : null;
  const logoError = first(sp.error)?.startsWith("image_") ? error : null;
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const team = startupTeam(s.id);
  const updates = startupUpdates(s.id);
  const readinessCount = startupReadinessItems(s.id).length;
  const deckLinks = db().prepare(
    "SELECT id, token, recipient_email, recipient_name, expires_at, revoked_at, view_count, last_viewed_at, created_at FROM deck_links WHERE startup_id = ? ORDER BY created_at DESC LIMIT 20"
  ).all(s.id) as {
    id: number; token: string; recipient_email: string; recipient_name: string | null;
    expires_at: string; revoked_at: string | null; view_count: number; last_viewed_at: string | null; created_at: string;
  }[];
  const deckRequests = db().prepare(
    `SELECT r.id, r.note, r.status, r.created_at, u.id AS req_user_id, u.name AS req_name, u.email AS req_email, u.headline AS req_headline
     FROM deck_access_requests r JOIN users u ON u.id = r.user_id
     WHERE r.startup_id = ? ORDER BY r.status = 'pending' DESC, r.created_at DESC LIMIT 20`
  ).all(s.id) as {
    id: number; note: string | null; status: string; created_at: string;
    req_user_id: number; req_name: string; req_email: string; req_headline: string | null;
  }[];
  const invites = db().prepare("SELECT token_hash, title, expires_at, used_at FROM startup_invites WHERE startup_id = ? ORDER BY created_at DESC LIMIT 20").all(s.id) as { token_hash: string; title: string; expires_at: string; used_at: string | null }[];
  // Fresh invite link, carried once from createInviteAction in a short-lived cookie.
  const flash = first(sp.invited) ? (await cookies()).get("mixlat_link")?.value : undefined;
  const inviteLink = flash?.startsWith(`${s.id}:`) ? flash.slice(String(s.id).length + 1) : null;
  const draft = error ? await takeDraft(`/${lang}/account/startups/${s.id}`) : null;
  // Other startups this person can manage, for the Founder Studio switcher.
  const others = myStartups(user.id).filter((m) => m.id !== s.id && m.my_role !== "member");
  const Back = lang === "ar" ? ArrowRight : ArrowLeft;
  return (
    <div className="container-page max-w-[64rem]">
      <nav aria-label={t.founderWorkspace.switchStartup} className="flex flex-wrap items-center gap-sm pt-lg text-label-lg">
        <Link href={`/${lang}/account/founder`} className="inline-flex items-center gap-1 font-headline text-deep-teal hover:underline">
          <Back className="size-4" aria-hidden /> {t.founderWorkspace.backToStudio}
        </Link>
        {others.length > 0 && (
          <>
            <span className="text-on-surface-subtle" aria-hidden>·</span>
            <span className="text-on-surface-subtle">{t.founderWorkspace.switchStartup}:</span>
            {others.map((m) => (
              <Link key={m.id} href={`/${lang}/account/startups/${m.id}`} className="chip hover:border-on-surface">{pick(m, "name", lang)}</Link>
            ))}
          </>
        )}
      </nav>
      <PageHeader title={`${t.startupForm.editTitle}: ${pick(s, "name", lang)}`}>
        <div className="flex flex-wrap items-center gap-sm">
          <VerificationBadge status={s.verification} lang={lang} />
          <Link href={`/${lang}/programs?tab=ventures&startup=${s.id}`} className="chip hover:border-on-surface">{t.investors.readiness}: {readinessCount}/{READINESS_ITEM_IDS.length}</Link>
          <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
          <Link href={`/${lang}/opportunities/submit?startup=${s.id}`} className="btn-ghost">{t.founderWorkspace.postJob}</Link>
        </div>
      </PageHeader>
      {first(sp.saved) && <div className="mb-base"><Notice kind="success">{t.startupForm.created}</Notice></div>}
      {first(sp.team) && <div className="mb-base"><Notice kind="success">{t.account.saved}</Notice></div>}
      {error && !deckError && !logoError && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      <StartupForm lang={lang} s={s} draft={draft} />

      <section id="updates" className="card mt-lg scroll-mt-24">
        <div className="flex flex-wrap items-start justify-between gap-sm">
          <div><h2 className="section-title">{t.founderWorkspace.updates}</h2><p className="mt-xs text-body-md text-on-surface-muted">{t.founderWorkspace.updatesNote}</p></div>
          <span className="chip tabular-nums">{updates.length}</span>
        </div>
        {first(sp.update) && <div className="mt-sm"><Notice kind="success">{first(sp.update) === "deleted" ? t.founderWorkspace.updateDeleted : t.founderWorkspace.updatePublished}</Notice></div>}
        <form action={publishStartupUpdateAction} className="mt-base flex flex-col gap-sm">
          <input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} />
          <TextArea label={t.founderWorkspace.updateMessage} name="body" required rows={4} />
          <button className="btn-primary self-start">{t.founderWorkspace.publishUpdate}</button>
        </form>
        <div className="mt-lg border-t border-outline pt-base">
          <h3 className="font-headline text-title-md">{t.founderWorkspace.updateHistory}</h3>
          {updates.length ? <ul className="mt-sm flex flex-col divide-y divide-outline">{updates.map((item) => <li key={item.id} className="flex flex-wrap items-start gap-sm py-md first:pt-0"><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap text-body-md text-on-surface">{item.body}</p><p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p></div><form action={deleteStartupUpdateAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} /><input type="hidden" name="update_id" value={item.id} /><button className="btn-ghost min-h-9">{t.founderWorkspace.removeUpdate}</button></form></li>)}</ul> : <p className="mt-sm text-body-md text-on-surface-subtle">{t.founderWorkspace.noUpdates}</p>}
        </div>
      </section>

      <section id="logo" className="card mt-lg scroll-mt-24">
        <h2 className="section-title">{t.img.logo}</h2>
        {first(sp.logo) && <div className="mt-sm"><Notice kind="success">{first(sp.logo) === "removed" ? t.img.removed : t.img.saved}</Notice></div>}
        <form method="post" action={`/api/v1/startups/${s.id}/logo`} encType="multipart/form-data" className="mt-base flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          <div className="flex items-center gap-base">
            <StartupLogo s={s} size="lg" />
            <div className="min-w-0 flex-1">
              <ImageUploadField id="logo-file" label={s.logo ? t.img.replace : t.img.upload} hint={t.img.hint} tooBig={t.img.tooBig} notImage={t.img.notImage} error={logoError} required />
            </div>
          </div>
          <div className="flex flex-wrap gap-sm">
            <button className="btn-primary">{t.img.save}</button>
            {s.logo && <button name="op" value="delete" className="btn border border-error text-error" formNoValidate>{t.img.remove}</button>}
          </div>
        </form>
      </section>

      <section id="deck" className="card mt-lg scroll-mt-24">
        <h2 className="section-title flex items-center gap-sm"><FileText className="size-5" aria-hidden />{t.deck.title}</h2>
        <p className="mt-xs text-body-md text-on-surface-muted">{t.deck.note}</p>
        {first(sp.deck) && <div className="mt-sm"><Notice kind="success">{first(sp.deck) === "link_created" ? t.deckShare.linkCreated : first(sp.deck) === "revoked" ? t.deckShare.linkRevoked : first(sp.deck) === "removed" ? t.account.saved : t.deck.uploaded}</Notice></div>}
        <form method="post" action={`/api/v1/startups/${s.id}/deck`} encType="multipart/form-data" className="mt-base flex flex-col gap-base">
          <input type="hidden" name="lang" value={lang} />
          {s.deck_file ? (
            <a href={`/api/v1/startups/${s.id}/deck`} target="_blank" rel="noopener" className="btn-teal self-start"><FileText className="size-4" aria-hidden /> {t.deck.view}</a>
          ) : (
            <p className="text-body-md text-on-surface-subtle">{t.deck.none}</p>
          )}
          <DeckFileField label={s.deck_file ? t.deck.replace : t.deck.upload} hint={t.deck.hint} tooBig={t.deck.tooBig} notPdf={t.deck.notPdf} error={deckError} />
          <fieldset>
            <legend className="label">{t.deck.who}</legend>
            <div className="flex flex-col gap-xs sm:flex-row sm:gap-lg">
              {(["investors", "members"] as const).map((v) => (
                <label key={v} className="flex items-center gap-sm text-body-md">
                  <input type="radio" name="deck_visibility" value={v} defaultChecked={(s.deck_visibility ?? "investors") === v} className="size-5 accent-deep-teal" />
                  {t.deck[v]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-sm">
            <button className="btn-primary">{t.deck.save}</button>
            {s.deck_file && <button name="op" value="delete" className="btn border border-error text-error" formNoValidate>{t.deck.remove}</button>}
          </div>
        </form>
        <div className="mt-xl border-t border-outline pt-lg">
          <h3 className="font-headline text-title-md">{t.deckShare.linksTitle}</h3>
          {s.deck_file ? (
            <form action={createDeckLinkAction} className="mt-sm grid gap-sm sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="startup_id" value={s.id} />
              <Field label={t.deckShare.recipientEmail} name="recipient_email" id={`dl-email-${s.id}`} type="email" required dir="ltr" />
              <Field label={t.deckShare.recipientName} name="recipient_name" id={`dl-name-${s.id}`} />
              <div>
                <label htmlFor={`dl-days-${s.id}`} className="label">{t.deckShare.expiresIn}</label>
                <select id={`dl-days-${s.id}`} name="days" defaultValue="14" className="field">
                  <option value="7">{t.deckShare.days7}</option>
                  <option value="14">{t.deckShare.days14}</option>
                </select>
              </div>
              <button className="btn-primary">{t.deckShare.createBtn}</button>
            </form>
          ) : (
            <p className="mt-sm text-body-md text-on-surface-subtle">{t.deck.none}</p>
          )}

          {deckLinks.length > 0 ? (
            <ul className="mt-base flex flex-col gap-sm">
              {deckLinks.map((dl) => {
                const nowStr = new Date().toISOString();
                const statusLabel = dl.revoked_at ? t.deckShare.revoked : dl.expires_at <= nowStr ? t.deckShare.expired : t.deckShare.active;
                const fullUrl = `${SITE_URL}/${lang}/deck/${dl.token}`;
                return (
                  <li key={dl.id} className="rounded-xl border border-outline bg-surface-subtle/50 p-md">
                    <div className="flex flex-wrap items-center justify-between gap-sm">
                      <div>
                        <p className="font-headline text-label-lg">
                          {dl.recipient_name ? `${dl.recipient_name} · ` : ""}
                          <span dir="ltr">{dl.recipient_email}</span>
                        </p>
                        <p className="text-label-md text-on-surface-subtle">
                          {statusLabel} · {t.deckShare.expires}: {formatDate(dl.expires_at, lang)} · {dl.view_count} {t.deckShare.views}
                          {dl.last_viewed_at ? ` · ${t.deckShare.lastViewed}: ${formatDate(dl.last_viewed_at, lang)}` : ` · ${t.deckShare.neverViewed}`}
                        </p>
                      </div>
                      {!dl.revoked_at && dl.expires_at > nowStr && (
                        <form action={revokeDeckLinkAction}>
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="id" value={dl.id} />
                          <button className="btn-ghost min-h-9">{t.deckShare.revoke}</button>
                        </form>
                      )}
                    </div>
                    {!dl.revoked_at && dl.expires_at > nowStr && (
                      <div className="mt-sm">
                        <CopyField value={fullUrl} label={t.security.copy} copiedLabel={t.common.linkCopied} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-sm text-body-md text-on-surface-subtle">{t.deckShare.noLinks}</p>
          )}
        </div>

        <div className="mt-xl border-t border-outline pt-lg">
          <div className="flex items-center justify-between gap-sm">
            <h3 className="font-headline text-title-md">{t.deckShare.requestsTitle}</h3>
            <span className="chip tabular-nums">{deckRequests.length}</span>
          </div>
          {deckRequests.length > 0 ? (
            <ul className="mt-sm flex flex-col divide-y divide-outline">
              {deckRequests.map((req) => (
                <li key={req.id} className="flex flex-col gap-sm py-md">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <div>
                      <p className="font-headline text-label-lg">
                        <Link href={`/${lang}/people/${req.req_user_id}`} className="hover:underline">{req.req_name}</Link>{" "}
                        <span className="text-label-md text-on-surface-subtle" dir="ltr">&lt;{req.req_email}&gt;</span>
                      </p>
                      {req.req_headline && <p className="text-label-md text-on-surface-subtle">{req.req_headline}</p>}
                    </div>
                    <span className="chip">{statusLabel(req.status, lang)}</span>
                  </div>
                  {req.note && <p className="text-body-md text-on-surface-muted">{req.note}</p>}
                  {req.status === "pending" && (
                    <form action={decideDeckAccessAction} className="flex flex-wrap gap-sm">
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="id" value={req.id} />
                      <button name="decision" value="approve" className="btn-primary min-h-9">{t.deckShare.approveAndSend}</button>
                      <button name="decision" value="decline" className="btn-ghost min-h-9">{t.deckShare.decline}</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-sm"><EmptyState>{t.deckShare.noRequests}</EmptyState></div>
          )}
        </div>
      </section>

      <section id="team" className="card mt-lg scroll-mt-24">
        <h2 className="section-title">{t.invite.members}</h2>
        <ul className="mt-base flex flex-col gap-sm">
          {team.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-sm rounded-md border border-outline p-md">
              <span className="flex-1">
                <Link href={`/${lang}/people/${m.id}`} className="font-headline text-label-lg underline-offset-4 hover:underline">{m.name}</Link>
                <span className="block text-label-md text-on-surface-subtle">{m.title}</span>
              </span>
              {m.id === s.owner_id ? (
                <span className="chip">{t.invite.owner}</span>
              ) : isOwner ? (
                <div className="flex flex-wrap items-center gap-xs">
                  <form action={setMemberRoleAction} className="flex items-center gap-xs">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="startup_id" value={s.id} />
                    <input type="hidden" name="user_id" value={m.id} />
                    <span className="chip">{m.role === "manager" ? t.invite.manager : t.invite.member}</span>
                    <button name="role" value={m.role === "manager" ? "member" : "manager"} className="btn-ghost min-h-9 px-base">
                      {m.role === "manager" ? t.invite.makeMember : t.invite.makeManager}
                    </button>
                  </form>
                  <form action={removeMemberAction}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="startup_id" value={s.id} />
                    <input type="hidden" name="user_id" value={m.id} />
                    <button className="btn-ghost min-h-9 px-base">{t.invite.remove}</button>
                  </form>
                </div>
              ) : (
                <span className="chip">{m.role === "manager" ? t.invite.manager : t.invite.member}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-sm text-label-md text-on-surface-subtle">{t.invite.rolesHelp}</p>
        <h3 className="mt-lg flex items-center gap-sm font-headline text-title-md"><UserPlus className="size-5" aria-hidden />{t.invite.invite}</h3>
        {inviteLink && (
          <div className="mt-sm flex flex-col gap-sm">
            <Notice kind="success">{t.invite.link}</Notice>
            <CopyField value={inviteLink} label={t.security.copy} copiedLabel={t.common.linkCopied} />
          </div>
        )}
        <div className="mt-lg border-t border-outline pt-base">
          <div className="flex items-center justify-between gap-sm"><h3 className="font-headline text-title-md">{t.founderWorkspace.invitationManagement}</h3><span className="chip tabular-nums">{invites.length}</span></div>
          {invites.length ? <ul className="mt-sm flex flex-col divide-y divide-outline">{invites.map((invite) => { const expired = !invite.used_at && invite.expires_at <= new Date().toISOString(); return <li key={invite.token_hash} className="flex flex-wrap items-center gap-sm py-sm"><div className="min-w-0 flex-1"><p className="font-headline text-label-lg">{invite.title}</p><p className="text-label-md text-on-surface-subtle">{invite.used_at ? t.founderWorkspace.inviteUsed : expired ? t.founderWorkspace.inviteExpired : t.founderWorkspace.invitePending} · {t.founderWorkspace.expires}: {formatDate(invite.expires_at, lang)}</p></div>{!invite.used_at && !expired && <form action={revokeInviteAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} /><input type="hidden" name="token_hash" value={invite.token_hash} /><button className="btn-ghost min-h-9">{t.founderWorkspace.revokeInvite}</button></form>}</li>; })}</ul> : <p className="mt-sm text-body-md text-on-surface-subtle">{t.founderWorkspace.noInvites}</p>}
        </div>
        <form action={createInviteAction} className="mt-sm flex flex-col gap-sm sm:flex-row sm:items-end">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="startup_id" value={s.id} />
          <div className="flex-1"><Field label={t.invite.role} name="title" required /></div>
          <div className="flex-1"><Field label={t.invite.emailOptional} name="email" type="email" autoComplete="off" dir="ltr" /></div>
          <button className="btn-primary">{t.invite.create}</button>
        </form>
      </section>
    </div>
  );
}
