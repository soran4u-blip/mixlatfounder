import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";\nimport { db } from "@/lib/db";
import { FileText, UserPlus } from "lucide-react";
import { DeckFileField } from "@/components/deck-file-field";
import { ImageUploadField } from "@/components/image-upload-field";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { hasRole, requireUser } from "@/lib/auth";
import { getStartupById, startupTeam, startupUpdates } from "@/lib/data";
import { createInviteAction, deleteStartupUpdateAction, publishStartupUpdateAction, removeMemberAction, revokeInviteAction } from "@/lib/actions";
import { CopyField } from "@/components/copy-field";
import { Field, TextArea } from "@/components/form-bits";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { Notice, PageHeader, VerificationBadge, StartupLogo } from "@/components/ui";
import { StartupForm } from "@/components/startup-form";

export const metadata: Metadata = { robots: { index: false } };

export default async function EditStartupPage({ params, searchParams }: PageProps<"/[lang]/account/startups/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const s = getStartupById(Number(id));
  if (!s || (s.owner_id !== user.id && !hasRole(user, "admin"))) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const error = formMessage(first(sp.error), lang);
  // Deck errors are shown next to the file field, not at the top of the page.
  const deckError = first(sp.error)?.startsWith("deck_") ? error : null;
  const logoError = first(sp.error)?.startsWith("image_") ? error : null;
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const team = startupTeam(s.id);\n  const updates = startupUpdates(s.id);\n  const invites = db().prepare("SELECT token_hash, title, expires_at, used_at FROM startup_invites WHERE startup_id = ? ORDER BY created_at DESC LIMIT 20").all(s.id) as { token_hash: string; title: string; expires_at: string; used_at: string | null }[];
  // Fresh invite link, carried once from createInviteAction in a short-lived cookie.
  const flash = first(sp.invited) ? (await cookies()).get("mixlat_link")?.value : undefined;
  const inviteLink = flash?.startsWith(`${s.id}:`) ? flash.slice(String(s.id).length + 1) : null;
  const draft = error ? await takeDraft(`/${lang}/account/startups/${s.id}`) : null;
  return (
    <div className="container-page max-w-[64rem]">
      <PageHeader title={`${t.startupForm.editTitle}: ${pick(s, "name", lang)}`}>
        <div className="flex flex-wrap items-center gap-sm">
          <VerificationBadge status={s.verification} lang={lang} />
          <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
        </div>
      </PageHeader>
      {first(sp.saved) && <div className="mb-base"><Notice kind="success">{t.startupForm.created}</Notice></div>}
      {first(sp.team) && <div className="mb-base"><Notice kind="success">{t.account.saved}</Notice></div>}
      {error && !deckError && !logoError && <div className="mb-base"><Notice kind="error">{error}</Notice></div>}
      <StartupForm lang={lang} s={s} draft={draft} />\n\n      <section id="updates" className="card mt-lg scroll-mt-24">\n        <div className="flex flex-wrap items-start justify-between gap-sm">\n          <div><h2 className="section-title">{t.founderWorkspace.updates}</h2><p className="mt-xs text-body-md text-on-surface-muted">{t.founderWorkspace.updatesNote}</p></div>\n          <span className="chip tabular-nums">{updates.length}</span>\n        </div>\n        {first(sp.update) && <div className="mt-sm"><Notice kind="success">{first(sp.update) === "deleted" ? t.founderWorkspace.updateDeleted : t.founderWorkspace.updatePublished}</Notice></div>}\n        <form action={publishStartupUpdateAction} className="mt-base flex flex-col gap-sm">\n          <input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} />\n          <TextArea label={t.founderWorkspace.updateMessage} name="body" required rows={4} />\n          <button className="btn-primary self-start">{t.founderWorkspace.publishUpdate}</button>\n        </form>\n        <div className="mt-lg border-t border-outline pt-base">\n          <h3 className="font-headline text-title-md">{t.founderWorkspace.updateHistory}</h3>\n          {updates.length ? <ul className="mt-sm flex flex-col divide-y divide-outline">{updates.map((item) => <li key={item.id} className="flex flex-wrap items-start gap-sm py-md first:pt-0"><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap text-body-md text-on-surface">{item.body}</p><p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p></div><form action={deleteStartupUpdateAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} /><input type="hidden" name="update_id" value={item.id} /><button className="btn-ghost min-h-9">{t.founderWorkspace.removeUpdate}</button></form></li>)}</ul> : <p className="mt-sm text-body-md text-on-surface-subtle">{t.founderWorkspace.noUpdates}</p>}\n        </div>\n      </section>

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
        {first(sp.deck) && <div className="mt-sm"><Notice kind="success">{first(sp.deck) === "removed" ? t.account.saved : t.deck.uploaded}</Notice></div>}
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
              ) : (
                <form action={removeMemberAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="startup_id" value={s.id} />
                  <input type="hidden" name="user_id" value={m.id} />
                  <button className="btn-ghost min-h-9 px-base">{t.invite.remove}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        <h3 className="mt-lg flex items-center gap-sm font-headline text-title-md"><UserPlus className="size-5" aria-hidden />{t.invite.invite}</h3>
        {inviteLink && (
          <div className="mt-sm flex flex-col gap-sm">
            <Notice kind="success">{t.invite.link}</Notice>
            <CopyField value={inviteLink} label={t.security.copy} copiedLabel={t.common.linkCopied} />
          </div>
        )}
        <div className="mt-lg border-t border-outline pt-base">\n          <div className="flex items-center justify-between gap-sm"><h3 className="font-headline text-title-md">{t.founderWorkspace.invitationManagement}</h3><span className="chip tabular-nums">{invites.length}</span></div>\n          {invites.length ? <ul className="mt-sm flex flex-col divide-y divide-outline">{invites.map((invite) => { const expired = !invite.used_at && invite.expires_at <= new Date().toISOString(); return <li key={invite.token_hash} className="flex flex-wrap items-center gap-sm py-sm"><div className="min-w-0 flex-1"><p className="font-headline text-label-lg">{invite.title}</p><p className="text-label-md text-on-surface-subtle">{invite.used_at ? t.founderWorkspace.inviteUsed : expired ? t.founderWorkspace.inviteExpired : t.founderWorkspace.invitePending} · {t.founderWorkspace.expires}: {formatDate(invite.expires_at, lang)}</p></div>{!invite.used_at && !expired && <form action={revokeInviteAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="startup_id" value={s.id} /><input type="hidden" name="token_hash" value={invite.token_hash} /><button className="btn-ghost min-h-9">{t.founderWorkspace.revokeInvite}</button></form>}</li>; })}</ul> : <p className="mt-sm text-body-md text-on-surface-subtle">{t.founderWorkspace.noInvites}</p>}\n        </div>\n        <form action={createInviteAction} className="mt-sm flex flex-col gap-sm sm:flex-row sm:items-end">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="startup_id" value={s.id} />
          <div className="flex-1"><Field label={t.invite.role} name="title" required /></div>
          <button className="btn-primary">{t.invite.create}</button>
        </form>
      </section>
    </div>
  );
}
