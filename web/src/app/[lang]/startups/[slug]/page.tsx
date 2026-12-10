import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarClock, ExternalLink, FileText, Globe, MapPin, Users } from "lucide-react";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import { canViewPerson, getStartup, startupRoles, startupTeam, startupUpdates } from "@/lib/data";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { requestIntroAction } from "@/lib/actions";
import { BUSINESS_MODELS, CITIES, SECTORS, STAGES, TEAM_SIZES, label } from "@/lib/taxonomy";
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
  const isOwner = user?.id === s.owner_id;
  const onTeam = team.some((m) => m.id === user?.id);
  const canSeeDeck = !!s.deck_file && !!user && (isOwner || onTeam || hasRole(user, "admin", "investor") || s.deck_visibility === "members");
  const canSeeFundraising = hasRole(user, "investor", "admin") || isOwner;
  const error = formMessage(first(sp.error), lang);
  const joined = first(sp.joined);
  // Refill the form after a server-side rejection (see lib/drafts.ts).
  const draft = error ? await takeDraft(`/${lang}/startups/${s.slug}`) : null;
  const d: Record<string, string> = draft?.values ?? {};

  const facts: [string, string][] = [
    [t.common.sector, label(SECTORS, s.sector, lang)],
    [t.common.stage, label(STAGES, s.stage, lang)],
    [t.common.teamSize, label(TEAM_SIZES, s.team_size, lang)],
    [t.common.model, label(BUSINESS_MODELS, s.business_model, lang)],
    [t.common.city, label(CITIES, s.city, lang)],
    ...(s.founded_year ? [[t.common.founded, String(s.founded_year)] as [string, string]] : []),
  ];

  return (
    <div className="container-page pt-xl">
      <nav className="mb-base text-body-md text-on-surface-subtle">
        <Link href={`/${lang}/startups`} className="hover:text-deep-teal hover:underline">{t.startups.title}</Link> / {pick(s, "name", lang)}
      </nav>

      {joined && <div className="mb-base"><Notice kind="success">{joined === "already" ? t.invite.already : t.invite.joined}</Notice></div>}
      <header className="card flex flex-col gap-base sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-base">
          <StartupLogo s={s} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-sm">
              <h1 className="font-headline text-headline-lg text-deep-teal">{pick(s, "name", lang)}</h1>
              <VerificationBadge status={s.verification} lang={lang} />
              <SampleTag show={s.is_sample} lang={lang} />
            </div>
            <p className="text-body-lg text-on-surface-muted">{pick(s, "tagline", lang)}</p>
            <div className="mt-sm flex flex-wrap gap-sm">
              <span className="chip"><MapPin className="size-3.5" aria-hidden />{label(CITIES, s.city, lang)}</span>
              <span className="chip">{label(SECTORS, s.sector, lang)}</span>
              <span className="chip">{label(STAGES, s.stage, lang)}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-sm">
          {s.website && (
            <a href={s.website} target="_blank" rel="noopener noreferrer" className="btn-ghost">
              <Globe className="size-4" aria-hidden /> {t.common.website}
            </a>
          )}
          {canSeeDeck && (
            <a href={`/api/v1/startups/${s.id}/deck`} target="_blank" rel="noopener" className="btn-teal"><FileText className="size-4" aria-hidden /> {t.deck.view}</a>
          )}
          <ShareButton title={pick(s, "name", lang)} label={t.common.share} copiedLabel={t.common.linkCopied} />
          {isOwner && <Link href={`/${lang}/account/startups/${s.id}`} className="btn-teal">{t.startupForm.editTitle}</Link>}
        </div>
      </header>

      <div className="mt-lg grid gap-lg lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-lg">
          <section className="card">
            <h2 className="section-title">{t.startups.about}</h2>
            <p className="mt-sm whitespace-pre-line text-body-lg text-on-surface-muted">{pick(s, "about", lang)}</p>
            {s.affiliation && (
              <p className="mt-base text-body-md text-on-surface-subtle"><strong>{t.startups.affiliation}:</strong> {s.affiliation}</p>
            )}
          </section>

          <section className="card">
            <h2 className="section-title flex items-center gap-sm"><Users className="size-5" aria-hidden /> {t.startups.team}</h2>
            <ul className="mt-base grid gap-base sm:grid-cols-2">
              {team.map((m) => (
                <li key={m.id} className="flex items-center gap-md rounded-md bg-surface-subtle p-md">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-deep-teal font-headline text-label-lg text-white">
                    {m.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </span>
                  <div>
                    <p className="font-headline text-title-md text-on-surface">
                      {m.visibility === "private" && !canViewPerson(m, user) ? "—" : canViewPerson(m, user) ? (
                        <Link href={`/${lang}/people/${m.id}`} className="underline-offset-4 hover:underline">{m.name}</Link>
                      ) : m.name}
                    </p>
                    <p className="text-body-md text-on-surface-subtle">{m.title}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="section-title flex items-center gap-sm"><CalendarClock className="size-5" aria-hidden /> {t.startups.updates}</h2>
            <ul className="mt-base flex flex-col gap-md">
              {updates.map((u) => (
                <li key={u.id} className="border-s-2 border-vibrant-coral ps-base">
                  <p className="text-body-md text-on-surface">{u.body}</p>
                  <p className="text-label-md text-on-surface-subtle">{formatDate(u.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="section-title">{t.startups.roles}</h2>
            {roles.length ? (
              <ul className="mt-base flex flex-col gap-md">
                {roles.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-sm rounded-md border border-outline p-md">
                    <div>
                      <p className="font-headline text-title-md text-on-surface">{pick(r, "title", lang)}</p>
                      <p className="text-body-md text-on-surface-subtle">{label(CITIES, r.city, lang)}</p>
                    </div>
                    <div className="flex items-center gap-sm">
                      <DeadlinePill deadline={r.deadline} lang={lang} />
                      <a href={r.apply_url} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                        {t.common.apply} <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-base"><EmptyState>{t.startups.noRoles}</EmptyState></div>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-lg">
          <section className="card">
            <dl className="flex flex-col divide-y divide-outline">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-sm py-sm">
                  <dt className="text-body-md text-on-surface-subtle">{k}</dt>
                  <dd className="font-headline text-label-lg text-on-surface">{v}</dd>
                </div>
              ))}
            </dl>
            {canSeeFundraising && s.fundraising_status && (
              <p className="mt-base rounded-md bg-coral-tint p-sm text-label-md text-coral-text">{t.startups.fundraising}</p>
            )}
          </section>

          {/* State what the badge means next to it, so it reads as earned, not decorative (trust-badge guidance). */}
          <section className="rounded-lg border border-outline bg-surface p-base">
            <div className="flex items-center gap-sm"><VerificationBadge status={s.verification} lang={lang} /></div>
            <p className="mt-sm text-body-md text-on-surface-muted">
              {s.verification === "verified" ? t.startupForm.verificationNote : t.startups.notVerifiedNote}
            </p>
            {s.verified_at && <p className="mt-xs text-label-md text-on-surface-subtle">{t.startups.verifiedOn} {formatDate(s.verified_at, lang)}</p>}
          </section>

          {!isOwner && (
            <section className="panel">
              <h2 className="font-headline text-title-lg">{t.startups.requestIntro}</h2>
              <p className="mt-xs text-body-md text-on-surface-muted">{t.startups.introNote}</p>
              {first(sp.intro) === "sent" && <div className="mt-base"><Notice kind="success">{t.startups.introSent}</Notice></div>}
              {error && <div className="mt-base"><Notice kind="error">{error}</Notice></div>}
              {user ? (
                <form key={draft?.token} action={requestIntroAction} className="mt-base flex flex-col gap-sm">
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="startup_id" value={s.id} />
                  <label htmlFor="message" className="font-headline text-label-lg">{t.startups.introMessage}</label>
                  <textarea id="message" name="message" defaultValue={d.message} required rows={3} maxLength={600} className="field" />
                  <button className="btn-primary">{t.startups.requestIntro}</button>
                </form>
              ) : (
                <Link href={`/${lang}/login?next=/${lang}/startups/${s.slug}`} className="btn-primary mt-base w-full">
                  {t.common.loginRequired}
                </Link>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
