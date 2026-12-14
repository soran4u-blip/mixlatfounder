import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarClock, MessageCircle, ExternalLink, FileText, Globe, MapPin, Users } from "lucide-react";
import { formatDate, getDictionary, isLocale, pick, raiseLine } from "@/lib/i18n";
import { db } from "@/lib/db";
import { canManageStartup, canViewDeck, canViewPerson, getStartup, isBookmarked, startupRoles, startupTeam, startupUpdates } from "@/lib/data";
import { BookmarkButton } from "@/components/bookmark-button";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { requestDeckAccessAction, requestIntroAction } from "@/lib/actions";
import { BUSINESS_MODELS, CITIES, SECTORS, STAGES, TEAM_SIZES, label, RAISE_INSTRUMENTS, RAISE_ROUNDS } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { takeDraft } from "@/lib/drafts";
import { ShareButton } from "@/components/share-button";
import { DeadlinePill, EmptyState, Notice, SampleTag, StartupLogo, VerificationBadge } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/startups/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const s = getStartup(slug);
  if (!s || !isLocale(lang)) return {};
  return { title: pick(s, "name", lang), description: pick(s, "tagline", lang) };
}

export default async function StartupProfile({ params, searchParams }: PageProps<"/[lang]/startups/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const s = getStartup(slug);
  if (!s) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const team = startupTeam(s.id);
  const updates = startupUpdates(s.id);
  const roles = startupRoles(s.id);
  const onTeam = team.some((m) => m.id === user?.id);
  // The startup's own people (owner or teammates) never see "request an introduction" to themselves.
  const ownTeam = !!user && (user.id === s.owner_id || onTeam);
  const canManage = canManageStartup(user, s);
  const bookmarked = user ? isBookmarked(user.id, "startup", s.id) : false;
  const deckReq = user && s.deck_file ? (db().prepare("SELECT status FROM deck_access_requests WHERE startup_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 1").get(s.id, user.id) as { status: string } | undefined) : undefined;
  const canSeeDeck = canViewDeck(user, s);
  const canSeeFundraising = hasRole(user, "investor", "admin") || canManage;
  const error = formMessage(first(sp.error), lang);
  const joined = first(sp.joined);
  const draft = error ? await takeDraft(`/${lang}/startups/${s.slug}`) : null;
  const d: Record<string, string> = draft?.values ?? {};
  const companyName = pick(s, "name", lang);

  const facts: [string, string][] = [
    [t.common.sector, label(SECTORS, s.sector, lang)],
    [t.common.stage, label(STAGES, s.stage, lang)],
    [t.common.teamSize, label(TEAM_SIZES, s.team_size, lang)],
    [t.common.model, label(BUSINESS_MODELS, s.business_model, lang)],
    [t.common.city, label(CITIES, s.city, lang)],
    ...(s.founded_year ? [[t.common.founded, String(s.founded_year)] as [string, string]] : []),
  ];

  return (
    <div className="container-page pb-3xl pt-lg">
      <nav aria-label="Breadcrumb" className="mb-base text-body-md text-on-surface-subtle">
        <Link href={`/${lang}/startups`} className="hover:text-deep-teal hover:underline">{t.startups.title}</Link>
        <span aria-hidden="true"> / </span><span aria-current="page">{companyName}</span>
      </nav>

      {joined && <div className="mb-base"><Notice kind="success">{joined === "already" ? t.invite.already : t.invite.joined}</Notice></div>}

      <header className="relative isolate overflow-hidden rounded-2xl border border-outline bg-surface shadow-card">
        <div aria-hidden className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-vibrant-coral via-coral-border to-deep-teal" />
        <div aria-hidden className="pointer-events-none absolute -end-20 -top-28 -z-10 size-72 rounded-full bg-coral-tint/70 blur-3xl" />
        <div className="flex flex-col gap-xl p-lg sm:p-xl lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-base sm:gap-lg">
            <div className="shrink-0 rounded-2xl border border-outline bg-surface-subtle p-sm">
              <StartupLogo s={s} size="lg" />
            </div>
            <div className="min-w-0">
              <div className="mb-sm flex flex-wrap items-center gap-sm">
                <VerificationBadge status={s.verification} lang={lang} />
                <SampleTag show={s.is_sample} lang={lang} />
              </div>
              <h1 className="break-words font-headline text-headline-lg text-on-surface sm:text-display-lg">{companyName}</h1>
              <p className="mt-xs max-w-[42rem] text-body-lg leading-relaxed text-on-surface-muted">{pick(s, "tagline", lang)}</p>
              <div className="mt-base flex flex-wrap gap-sm">
                <span className="chip"><MapPin className="size-3.5" aria-hidden />{label(CITIES, s.city, lang)}</span>
                <span className="chip">{label(SECTORS, s.sector, lang)}</span>
                <span className="chip">{label(STAGES, s.stage, lang)}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-sm lg:max-w-[280px] lg:justify-end">
            {/* The profile's main action sits beside the name, not only in the sidebar below the fold. */}
            {!ownTeam && (
              <a href="#request-intro" className="btn-primary w-full sm:w-auto">
                <MessageCircle className="size-4 text-vibrant-coral" aria-hidden />{t.startups.requestIntro}
              </a>
            )}
            {s.website && <a href={s.website} target="_blank" rel="noopener noreferrer" className="btn-ghost"><Globe className="size-4" aria-hidden />{t.common.website}</a>}
            {canSeeDeck && <a href={`/api/v1/startups/${s.id}/deck`} target="_blank" rel="noopener" className="btn-teal"><FileText className="size-4" aria-hidden />{t.deck.view}</a>}
            <BookmarkButton
              lang={lang} targetType="startup" targetId={s.id} bookmarked={bookmarked} backTo={`/${lang}/startups/${s.slug}`} signedIn={!!user}
              labels={user && hasRole(user, "investor") ? { save: t.bookmarks.watchlistAdd, saved: t.bookmarks.watchlistSaved } : undefined}
            />
            <ShareButton title={companyName} label={t.common.share} copiedLabel={t.common.linkCopied} />
            {canManage && <Link href={`/${lang}/account/startups/${s.id}`} className="btn-primary">{t.startupForm.editTitle}</Link>}
          </div>
        </div>
        <nav aria-label={lang === "ar" ? "أقسام الملف" : "Profile sections"} className="flex flex-wrap items-center gap-x-lg gap-y-sm border-t border-outline bg-surface-subtle px-lg py-md text-label-md text-on-surface-muted sm:px-xl">
          <a href="#overview" className="hover:text-coral-text hover:underline">{t.startups.about}</a>
          <a href="#team" className="hover:text-coral-text hover:underline">{t.startups.team} <span className="tabular-nums">({team.length})</span></a>
          <a href="#updates" className="hover:text-coral-text hover:underline">{t.startups.updates}</a>
          <a href="#opportunities" className="hover:text-coral-text hover:underline">{t.startups.roles} <span className="tabular-nums">({roles.length})</span></a>
        </nav>
      </header>

      <div className="mt-xl grid items-start gap-lg lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-lg">
          <section id="overview" className="scroll-mt-6 rounded-2xl border border-outline bg-surface p-lg sm:p-xl">
            <div className="mb-base flex items-center justify-between gap-sm">
              <h2 className="section-title">{t.startups.about}</h2>
              <span className="text-label-md text-on-surface-subtle">{label(SECTORS, s.sector, lang)}</span>
            </div>
            <p className="whitespace-pre-line text-body-lg leading-[1.85] text-on-surface-muted">{pick(s, "about", lang)}</p>
            {s.affiliation && <p className="mt-lg border-s-2 border-vibrant-coral ps-base text-body-md text-on-surface-subtle"><strong>{t.startups.affiliation}:</strong> {s.affiliation}</p>}
          </section>

          <section id="team" className="scroll-mt-6 rounded-2xl border border-outline bg-surface p-lg sm:p-xl">
            <div className="mb-base flex items-center justify-between gap-sm">
              <h2 className="section-title flex items-center gap-sm"><Users className="size-5" aria-hidden />{t.startups.team}</h2>
              <span className="rounded-full bg-surface-subtle px-sm py-xs text-label-md tabular-nums text-on-surface-muted">{team.length}</span>
            </div>
            {team.length ? (
              <ul className="grid gap-sm sm:grid-cols-2">
                {team.map((m) => (
                  <li key={m.id} className="flex min-w-0 items-center gap-md rounded-xl border border-outline bg-surface-subtle/60 p-md">
                    <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-deep-teal font-headline text-label-lg text-white">
                      {m.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-headline text-title-md text-on-surface">
                        {m.visibility === "private" && !canViewPerson(m, user) ? "—" : canViewPerson(m, user) ? (
                          <Link href={`/${lang}/people/${m.id}`} className="underline-offset-4 hover:text-coral-text hover:underline">{m.name}</Link>
                        ) : m.name}
                      </p>
                      <p className="truncate text-body-md text-on-surface-subtle">{m.title}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState>{t.common.noResults}</EmptyState>}
          </section>

          <section id="updates" className="scroll-mt-6 rounded-2xl border border-outline bg-surface p-lg sm:p-xl">
            <h2 className="section-title flex items-center gap-sm"><CalendarClock className="size-5" aria-hidden />{t.startups.updates}</h2>
            {updates.length ? (
              <ol className="mt-lg space-y-lg">
                {updates.map((u) => (
                  <li key={u.id} className="relative border-s-2 border-coral-border ps-lg">
                    <span aria-hidden="true" className="absolute -start-[5px] top-1 size-2 rounded-full bg-vibrant-coral" />
                    <p className="whitespace-pre-line text-body-md leading-relaxed text-on-surface">{u.body}</p>
                    <time dateTime={u.created_at} className="mt-xs block text-label-md text-on-surface-subtle">{formatDate(u.created_at, lang)}</time>
                  </li>
                ))}
              </ol>
            ) : <div className="mt-base"><EmptyState>{t.common.noResults}</EmptyState></div>}
          </section>

          <section id="opportunities" className="scroll-mt-6 rounded-2xl border border-outline bg-surface p-lg sm:p-xl">
            <div className="mb-base flex items-center justify-between gap-sm">
              <h2 className="section-title">{t.startups.roles}</h2>
              <span className="rounded-full bg-surface-subtle px-sm py-xs text-label-md tabular-nums text-on-surface-muted">{roles.length}</span>
            </div>
            {roles.length ? (
              <ul className="flex flex-col gap-sm">
                {roles.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-base rounded-xl border border-outline p-md transition-colors hover:bg-surface-subtle/60">
                    <div className="min-w-0">
                      <Link href={`/${lang}/opportunities/${r.id}`} className="font-headline text-title-md text-on-surface hover:underline">{pick(r, "title", lang)}</Link>
                      <p className="mt-1 text-body-md text-on-surface-subtle">{label(CITIES, r.city, lang)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-sm">
                      <DeadlinePill deadline={r.deadline} lang={lang} />
                      {r.apply_mode === "native" ? (
                        <Link href={`/${lang}/opportunities/${r.id}/apply`} className="btn-ghost">{t.common.apply}</Link>
                      ) : (
                        <a href={r.apply_url} target="_blank" rel="noopener noreferrer" className="btn-ghost">{t.common.apply}<ExternalLink className="size-3.5" aria-hidden /></a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <EmptyState>{t.startups.noRoles}</EmptyState>}
          </section>
        </div>

        <aside className="flex flex-col gap-lg lg:sticky lg:top-6">
          <section className="rounded-2xl border border-outline bg-surface p-lg shadow-card">
            <h2 className="mb-sm font-headline text-title-lg text-on-surface">{lang === "ar" ? "ملخص الشركة" : "Company snapshot"}</h2>
            <dl className="flex flex-col divide-y divide-outline">
              {facts.map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-md py-md first:pt-sm last:pb-sm">
                  <dt className="text-body-md text-on-surface-subtle">{k}</dt>
                  <dd className="max-w-[58%] text-end font-headline text-label-lg text-on-surface">{v}</dd>
                </div>
              ))}
            </dl>
            {canSeeFundraising && s.fundraising_status && (
              <div className="mt-base rounded-lg bg-coral-tint p-sm text-label-md text-coral-text">
                <p>{t.startups.fundraising}</p>
                {raiseLine(s, lang, RAISE_ROUNDS, RAISE_INSTRUMENTS) && <p className="mt-1 font-headline font-semibold tabular-nums">{raiseLine(s, lang, RAISE_ROUNDS, RAISE_INSTRUMENTS)}</p>}
                <dl className="mt-1 grid gap-0.5 text-on-surface-muted">
                  {!!s.raise_valuation_usd && <div><dt className="inline">{t.startupForm.raiseValuation.replace(/ \(.*\)$/, "")}: </dt><dd className="inline tabular-nums">{new Intl.NumberFormat(lang === "ar" ? "ar-IQ" : "en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(s.raise_valuation_usd)}</dd></div>}
                  {s.raise_close && <div><dt className="inline">{t.startupForm.raiseClose}: </dt><dd className="inline">{formatDate(s.raise_close, lang)}</dd></div>}
                  {s.raise_traction && <div><dt className="inline">{t.startupForm.raiseTraction.replace(/ \(.*\)$/, "")}: </dt><dd className="inline">{s.raise_traction}</dd></div>}
                  {s.raise_use && <div><dt className="inline">{t.startupForm.raiseUse}: </dt><dd className="inline">{s.raise_use}</dd></div>}
                </dl>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-outline bg-surface p-lg">
            <div className="flex items-center gap-sm"><VerificationBadge status={s.verification} lang={lang} /></div>
            <p className="mt-sm text-body-md leading-relaxed text-on-surface-muted">{s.verification === "verified" ? t.startupForm.verificationNote : t.startups.notVerifiedNote}</p>
            {s.verified_at && <p className="mt-sm border-t border-outline pt-sm text-label-md text-on-surface-subtle">{t.startups.verifiedOn} {formatDate(s.verified_at, lang)}</p>}
          </section>

          {!ownTeam && s.deck_file && !canSeeDeck && (
            <section id="deck-access" className="scroll-mt-24 rounded-2xl border border-outline bg-surface p-lg">
              <h2 className="font-headline text-title-md text-on-surface">{t.deckShare.requestTitle}</h2>
              {first(sp.deckreq) === "sent" || deckReq?.status === "pending" ? (
                <div className="mt-sm"><Notice kind="success">{t.deckShare.requestPending}</Notice></div>
              ) : user ? (
                <form action={requestDeckAccessAction} className="mt-sm flex flex-col gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="startup_id" value={s.id} />
                  <input type="hidden" name="back" value={`/${lang}/startups/${s.slug}#deck-access`} />
                  <p className="text-body-md text-on-surface-muted">{t.deckShare.requestNote}</p>
                  <textarea name="note" rows={3} maxLength={500} className="field" />
                  <button className="btn-teal w-full">{t.deckShare.requestBtn}</button>
                </form>
              ) : (
                <Link href={`/${lang}/login?next=/${lang}/startups/${s.slug}#deck-access`} className="btn-ghost mt-sm w-full">{t.common.loginRequired}</Link>
              )}
            </section>
          )}
          {!ownTeam && (
            <section id="request-intro" className="scroll-mt-24 rounded-2xl border border-coral-border bg-coral-tint/35 p-lg">
              <h2 className="font-headline text-title-lg text-on-surface">{t.startups.requestIntro}</h2>
              <p className="mt-xs text-body-md leading-relaxed text-on-surface-muted">{t.startups.introNote}</p>
              {first(sp.intro) === "sent" && <div className="mt-base"><Notice kind="success">{t.startups.introSent}</Notice></div>}
              {error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
              {user ? (
                <form key={draft?.token} action={requestIntroAction} className="mt-base flex flex-col gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="startup_id" value={s.id} />
                  <label htmlFor="message" className="font-headline text-label-lg">{t.startups.introMessage}</label>
                  <textarea id="message" name="message" defaultValue={d.message} required rows={4} maxLength={600} className="field bg-surface" />
                  <button className="btn-primary w-full">{t.startups.requestIntro}<ArrowUpRight className="size-4" aria-hidden /></button>
                </form>
              ) : (
                <Link href={`/${lang}/login?next=/${lang}/startups/${s.slug}`} className="btn-primary mt-base w-full">{t.common.loginRequired}</Link>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
