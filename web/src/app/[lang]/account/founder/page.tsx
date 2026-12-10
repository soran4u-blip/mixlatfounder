import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, Building2, FileText, MessageCircle, Plus, Users, BriefcaseBusiness } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import type { Startup } from "@/lib/data";
import { EmptyState, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type WorkspaceStartup = Startup & {
  team_count: number;
  update_count: number;
  role_count: number;
  pending_intros: number;
};

export default async function FounderWorkspacePage({ params }: PageProps<"/[lang]/account/founder">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const t = getDictionary(lang);
  const startups = db().prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM startup_members m WHERE m.startup_id = s.id) AS team_count,
      (SELECT COUNT(*) FROM startup_updates u WHERE u.startup_id = s.id) AS update_count,
      (SELECT COUNT(*) FROM opportunities o WHERE o.startup_id = s.id AND o.category = 'job' AND o.status = 'published' AND o.deadline >= date('now')) AS role_count,
      (SELECT COUNT(*) FROM intro_requests i WHERE i.startup_id = s.id AND i.status = 'pending') AS pending_intros
    FROM startups s WHERE s.owner_id = ? ORDER BY s.created_at DESC
  `).all(user.id) as WorkspaceStartup[];

  const totalPending = startups.reduce((n, s) => n + s.pending_intros, 0);
  const totalTeam = startups.reduce((n, s) => n + s.team_count, 0);
  const totalRoles = startups.reduce((n, s) => n + s.role_count, 0);
  const totalUpdates = startups.reduce((n, s) => n + s.update_count, 0);

  const partnerIntros = db().prepare(`
    SELECT pi.id, pi.status, pi.note, pi.created_at, s.name_en AS startup, q.org_name
    FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id
    WHERE s.owner_id = ? ORDER BY CASE pi.status WHEN 'proposed' THEN 0 ELSE 1 END, pi.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; status: string; note: string | null; created_at: string; startup: string; org_name: string }[];

  const introRequests = db().prepare(`
    SELECT i.id, i.message, i.created_at, u.name AS requester, s.name_en AS startup
    FROM intro_requests i JOIN startups s ON s.id = i.startup_id JOIN users u ON u.id = i.requester_id
    WHERE s.owner_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; message: string; created_at: string; requester: string; startup: string }[];

  const workspaceLabel = (status: string) => ({
    proposed: t.founderWorkspace.proposed,
    accepted: t.founderWorkspace.accepted,
    declined: t.founderWorkspace.declined,
    introduced: t.founderWorkspace.introduced,
    closed: t.founderWorkspace.closed,
  } as Record<string, string>)[status] ?? status;

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.founderWorkspace.title} intro={t.founderWorkspace.intro}>
        <Link href={`/${lang}/account`} className="btn-ghost">{t.founderWorkspace.account}</Link>
      </PageHeader>

      <section className="mb-xl grid gap-sm sm:grid-cols-2 lg:grid-cols-4" aria-label={t.founderWorkspace.overview}>
        {[
          { label: t.founderWorkspace.startups, value: startups.length, icon: Building2 },
          { label: t.founderWorkspace.pendingIntros, value: totalPending, icon: MessageCircle },
          { label: t.founderWorkspace.teamMembers, value: totalTeam, icon: Users },
          { label: t.founderWorkspace.openRoles, value: totalRoles, icon: BriefcaseBusiness },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-outline bg-surface p-lg">
            <div className="flex items-center justify-between gap-sm">
              <span className="text-label-md text-on-surface-subtle">{label}</span>
              <Icon className="size-5 text-coral-text" aria-hidden />
            </div>
            <p className="mt-sm font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
          </div>
        ))}
      </section>

      {startups.length ? (
        <section aria-labelledby="workspace-startups">
          <div className="mb-base flex flex-wrap items-end justify-between gap-base">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.yourPortfolio}</p>
              <h2 id="workspace-startups" className="section-title">{t.founderWorkspace.manageStartups}</h2>
            </div>
            <Link href={`/${lang}/account/startups/new`} className="btn-primary"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
          </div>
          <div className="grid gap-lg xl:grid-cols-2">
            {startups.map((s) => {
              const checks = [!!s.name_en, !!s.tagline_en, !!s.about_en, !!s.sector, !!s.city, !!s.stage, !!s.team_size, !!s.business_model, !!s.website, !!s.logo, !!s.founded_year];
              const completion = Math.round(checks.filter(Boolean).length / checks.length * 100);
              return (
                <article key={s.id} className="rounded-2xl border border-outline bg-surface p-lg shadow-card">
                  <div className="flex items-start gap-md">
                    <StartupLogo s={s} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-sm">
                        <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
                        <VerificationBadge status={s.verification} lang={lang} />
                      </div>
                      <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
                    </div>
                  </div>

                  <div className="mt-lg">
                    <div className="mb-xs flex items-center justify-between gap-sm">
                      <span className="font-headline text-label-md text-on-surface">{t.founderWorkspace.profileCompleteness}</span>
                      <span className="font-headline text-label-md tabular-nums text-on-surface-muted">{completion}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-label={t.founderWorkspace.profileCompleteness} aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-deep-teal" style={{ width: `${completion}%` }} />
                    </div>
                    {completion < 100 && <p className="mt-xs text-label-md text-on-surface-subtle">{t.founderWorkspace.completeProfileHint}</p>}
                  </div>

                  <div className="mt-lg grid grid-cols-2 gap-sm border-y border-outline py-md sm:grid-cols-4">
                    {[
                      [t.founderWorkspace.teamMembers, s.team_count],
                      [t.founderWorkspace.updates, s.update_count],
                      [t.founderWorkspace.openRoles, s.role_count],
                      [t.founderWorkspace.pendingIntros, s.pending_intros],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <p className="font-headline text-title-lg tabular-nums text-on-surface">{value}</p>
                        <p className="truncate text-label-md text-on-surface-subtle">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-lg flex flex-wrap gap-sm">
                    <Link href={`/${lang}/account/startups/${s.id}`} className="btn-primary">{t.founderWorkspace.manage}<ArrowUpRight className="size-4" aria-hidden /></Link>
                    <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#team`} className="btn-ghost"><Users className="size-4" aria-hidden />{t.invite.members}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#deck`} className="btn-ghost"><FileText className="size-4" aria-hidden />{t.deck.title}</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-outline bg-surface p-xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-coral-tint text-coral-text"><Building2 className="size-7" aria-hidden /></div>
          <h2 className="mt-base font-headline text-title-lg text-on-surface">{t.founderWorkspace.emptyTitle}</h2>
          <p className="mx-auto mt-xs max-w-xl text-body-md text-on-surface-muted">{t.founderWorkspace.emptyBody}</p>
          <Link href={`/${lang}/account/startups/new`} className="btn-primary mt-lg"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
        </section>
      )}

      <div className="mt-2xl grid items-start gap-lg lg:grid-cols-2">
        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.inbox}</p>
              <h2 className="section-title">{t.account.intros}</h2>
            </div>
            <span className="chip tabular-nums">{introRequests.length}</span>
          </div>
          {introRequests.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {introRequests.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <p className="font-headline text-label-lg text-on-surface">{item.requester} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                  <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.message}</p>
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPendingIntros}</EmptyState>}
          <Link import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, Building2, FileText, MessageCircle, Plus, Users, BriefcaseBusiness } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import type { Startup } from "@/lib/data";
import { EmptyState, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type WorkspaceStartup = Startup & {
  team_count: number;
  update_count: number;
  role_count: number;
  pending_intros: number;
};

export default async function FounderWorkspacePage({ params }: PageProps<"/[lang]/account/founder">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const t = getDictionary(lang);
  const startups = db().prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM startup_members m WHERE m.startup_id = s.id) AS team_count,
      (SELECT COUNT(*) FROM startup_updates u WHERE u.startup_id = s.id) AS update_count,
      (SELECT COUNT(*) FROM opportunities o WHERE o.startup_id = s.id AND o.category = 'job' AND o.status = 'published' AND o.deadline >= date('now')) AS role_count,
      (SELECT COUNT(*) FROM intro_requests i WHERE i.startup_id = s.id AND i.status = 'pending') AS pending_intros
    FROM startups s WHERE s.owner_id = ? ORDER BY s.created_at DESC
  `).all(user.id) as WorkspaceStartup[];

  const totalPending = startups.reduce((n, s) => n + s.pending_intros, 0);
  const totalTeam = startups.reduce((n, s) => n + s.team_count, 0);
  const totalRoles = startups.reduce((n, s) => n + s.role_count, 0);
  const totalUpdates = startups.reduce((n, s) => n + s.update_count, 0);

  const partnerIntros = db().prepare(`
    SELECT pi.id, pi.status, pi.note, pi.created_at, s.name_en AS startup, q.org_name
    FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id
    WHERE s.owner_id = ? ORDER BY CASE pi.status WHEN 'proposed' THEN 0 ELSE 1 END, pi.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; status: string; note: string | null; created_at: string; startup: string; org_name: string }[];

  const introRequests = db().prepare(`
    SELECT i.id, i.message, i.created_at, u.name AS requester, s.name_en AS startup
    FROM intro_requests i JOIN startups s ON s.id = i.startup_id JOIN users u ON u.id = i.requester_id
    WHERE s.owner_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; message: string; created_at: string; requester: string; startup: string }[];

  const workspaceLabel = (status: string) => ({
    proposed: t.founderWorkspace.proposed,
    accepted: t.founderWorkspace.accepted,
    declined: t.founderWorkspace.declined,
    introduced: t.founderWorkspace.introduced,
    closed: t.founderWorkspace.closed,
  } as Record<string, string>)[status] ?? status;

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.founderWorkspace.title} intro={t.founderWorkspace.intro}>
        <Link href={`/${lang}/account#intro-inbox`} className="btn-ghost">{t.founderWorkspace.account}</Link>
      </PageHeader>

      <section className="mb-xl grid gap-sm sm:grid-cols-2 lg:grid-cols-4" aria-label={t.founderWorkspace.overview}>
        {[
          { label: t.founderWorkspace.startups, value: startups.length, icon: Building2 },
          { label: t.founderWorkspace.pendingIntros, value: totalPending, icon: MessageCircle },
          { label: t.founderWorkspace.teamMembers, value: totalTeam, icon: Users },
          { label: t.founderWorkspace.openRoles, value: totalRoles, icon: BriefcaseBusiness },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-outline bg-surface p-lg">
            <div className="flex items-center justify-between gap-sm">
              <span className="text-label-md text-on-surface-subtle">{label}</span>
              <Icon className="size-5 text-coral-text" aria-hidden />
            </div>
            <p className="mt-sm font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
          </div>
        ))}
      </section>

      {startups.length ? (
        <section aria-labelledby="workspace-startups">
          <div className="mb-base flex flex-wrap items-end justify-between gap-base">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.yourPortfolio}</p>
              <h2 id="workspace-startups" className="section-title">{t.founderWorkspace.manageStartups}</h2>
            </div>
            <Link href={`/${lang}/account/startups/new`} className="btn-primary"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
          </div>
          <div className="grid gap-lg xl:grid-cols-2">
            {startups.map((s) => {
              const checks = [!!s.name_en, !!s.tagline_en, !!s.about_en, !!s.sector, !!s.city, !!s.stage, !!s.team_size, !!s.business_model, !!s.website, !!s.logo, !!s.founded_year];
              const completion = Math.round(checks.filter(Boolean).length / checks.length * 100);
              return (
                <article key={s.id} className="rounded-2xl border border-outline bg-surface p-lg shadow-card">
                  <div className="flex items-start gap-md">
                    <StartupLogo s={s} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-sm">
                        <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
                        <VerificationBadge status={s.verification} lang={lang} />
                      </div>
                      <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
                    </div>
                  </div>

                  <div className="mt-lg">
                    <div className="mb-xs flex items-center justify-between gap-sm">
                      <span className="font-headline text-label-md text-on-surface">{t.founderWorkspace.profileCompleteness}</span>
                      <span className="font-headline text-label-md tabular-nums text-on-surface-muted">{completion}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-label={t.founderWorkspace.profileCompleteness} aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-deep-teal" style={{ width: `${completion}%` }} />
                    </div>
                    {completion < 100 && <p className="mt-xs text-label-md text-on-surface-subtle">{t.founderWorkspace.completeProfileHint}</p>}
                  </div>

                  <div className="mt-lg grid grid-cols-2 gap-sm border-y border-outline py-md sm:grid-cols-4">
                    {[
                      [t.founderWorkspace.teamMembers, s.team_count],
                      [t.founderWorkspace.updates, s.update_count],
                      [t.founderWorkspace.openRoles, s.role_count],
                      [t.founderWorkspace.pendingIntros, s.pending_intros],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <p className="font-headline text-title-lg tabular-nums text-on-surface">{value}</p>
                        <p className="truncate text-label-md text-on-surface-subtle">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-lg flex flex-wrap gap-sm">
                    <Link href={`/${lang}/account/startups/${s.id}`} className="btn-primary">{t.founderWorkspace.manage}<ArrowUpRight className="size-4" aria-hidden /></Link>
                    <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#team`} className="btn-ghost"><Users className="size-4" aria-hidden />{t.invite.members}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#deck`} className="btn-ghost"><FileText className="size-4" aria-hidden />{t.deck.title}</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-outline bg-surface p-xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-coral-tint text-coral-text"><Building2 className="size-7" aria-hidden /></div>
          <h2 className="mt-base font-headline text-title-lg text-on-surface">{t.founderWorkspace.emptyTitle}</h2>
          <p className="mx-auto mt-xs max-w-xl text-body-md text-on-surface-muted">{t.founderWorkspace.emptyBody}</p>
          <Link href={`/${lang}/account/startups/new`} className="btn-primary mt-lg"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
        </section>
      )}

      <div className="mt-2xl grid items-start gap-lg lg:grid-cols-2">
        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.inbox}</p>
              <h2 className="section-title">{t.account.intros}</h2>
            </div>
            <span className="chip tabular-nums">{introRequests.length}</span>
          </div>
          {introRequests.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {introRequests.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <p className="font-headline text-label-lg text-on-surface">{item.requester} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                  <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.message}</p>
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPendingIntros}</EmptyState>}
          <Link 
        </section>

        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.relationships}</p>
              <h2 className="section-title">{t.pintro.mine}</h2>
            </div>
            <span className="chip tabular-nums">{partnerIntros.length}</span>
          </div>
          {partnerIntros.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {partnerIntros.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <p className="font-headline text-label-lg text-on-surface">{item.org_name} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                    <span className="chip">{workspaceLabel(item.status)}</span>
                  </div>
                  {item.note && <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.note}</p>}
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPartnerIntros}</EmptyState>}
          <Link import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, Building2, FileText, MessageCircle, Plus, Users, BriefcaseBusiness } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import type { Startup } from "@/lib/data";
import { EmptyState, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type WorkspaceStartup = Startup & {
  team_count: number;
  update_count: number;
  role_count: number;
  pending_intros: number;
};

export default async function FounderWorkspacePage({ params }: PageProps<"/[lang]/account/founder">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const t = getDictionary(lang);
  const startups = db().prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM startup_members m WHERE m.startup_id = s.id) AS team_count,
      (SELECT COUNT(*) FROM startup_updates u WHERE u.startup_id = s.id) AS update_count,
      (SELECT COUNT(*) FROM opportunities o WHERE o.startup_id = s.id AND o.category = 'job' AND o.status = 'published' AND o.deadline >= date('now')) AS role_count,
      (SELECT COUNT(*) FROM intro_requests i WHERE i.startup_id = s.id AND i.status = 'pending') AS pending_intros
    FROM startups s WHERE s.owner_id = ? ORDER BY s.created_at DESC
  `).all(user.id) as WorkspaceStartup[];

  const totalPending = startups.reduce((n, s) => n + s.pending_intros, 0);
  const totalTeam = startups.reduce((n, s) => n + s.team_count, 0);
  const totalRoles = startups.reduce((n, s) => n + s.role_count, 0);
  const totalUpdates = startups.reduce((n, s) => n + s.update_count, 0);

  const partnerIntros = db().prepare(`
    SELECT pi.id, pi.status, pi.note, pi.created_at, s.name_en AS startup, q.org_name
    FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id
    WHERE s.owner_id = ? ORDER BY CASE pi.status WHEN 'proposed' THEN 0 ELSE 1 END, pi.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; status: string; note: string | null; created_at: string; startup: string; org_name: string }[];

  const introRequests = db().prepare(`
    SELECT i.id, i.message, i.created_at, u.name AS requester, s.name_en AS startup
    FROM intro_requests i JOIN startups s ON s.id = i.startup_id JOIN users u ON u.id = i.requester_id
    WHERE s.owner_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; message: string; created_at: string; requester: string; startup: string }[];

  const workspaceLabel = (status: string) => ({
    proposed: t.founderWorkspace.proposed,
    accepted: t.founderWorkspace.accepted,
    declined: t.founderWorkspace.declined,
    introduced: t.founderWorkspace.introduced,
    closed: t.founderWorkspace.closed,
  } as Record<string, string>)[status] ?? status;

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.founderWorkspace.title} intro={t.founderWorkspace.intro}>
        <Link href={`/${lang}/account#partner-inbox`} className="btn-ghost">{t.founderWorkspace.account}</Link>
      </PageHeader>

      <section className="mb-xl grid gap-sm sm:grid-cols-2 lg:grid-cols-4" aria-label={t.founderWorkspace.overview}>
        {[
          { label: t.founderWorkspace.startups, value: startups.length, icon: Building2 },
          { label: t.founderWorkspace.pendingIntros, value: totalPending, icon: MessageCircle },
          { label: t.founderWorkspace.teamMembers, value: totalTeam, icon: Users },
          { label: t.founderWorkspace.openRoles, value: totalRoles, icon: BriefcaseBusiness },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-outline bg-surface p-lg">
            <div className="flex items-center justify-between gap-sm">
              <span className="text-label-md text-on-surface-subtle">{label}</span>
              <Icon className="size-5 text-coral-text" aria-hidden />
            </div>
            <p className="mt-sm font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
          </div>
        ))}
      </section>

      {startups.length ? (
        <section aria-labelledby="workspace-startups">
          <div className="mb-base flex flex-wrap items-end justify-between gap-base">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.yourPortfolio}</p>
              <h2 id="workspace-startups" className="section-title">{t.founderWorkspace.manageStartups}</h2>
            </div>
            <Link href={`/${lang}/account/startups/new`} className="btn-primary"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
          </div>
          <div className="grid gap-lg xl:grid-cols-2">
            {startups.map((s) => {
              const checks = [!!s.name_en, !!s.tagline_en, !!s.about_en, !!s.sector, !!s.city, !!s.stage, !!s.team_size, !!s.business_model, !!s.website, !!s.logo, !!s.founded_year];
              const completion = Math.round(checks.filter(Boolean).length / checks.length * 100);
              return (
                <article key={s.id} className="rounded-2xl border border-outline bg-surface p-lg shadow-card">
                  <div className="flex items-start gap-md">
                    <StartupLogo s={s} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-sm">
                        <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
                        <VerificationBadge status={s.verification} lang={lang} />
                      </div>
                      <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
                    </div>
                  </div>

                  <div className="mt-lg">
                    <div className="mb-xs flex items-center justify-between gap-sm">
                      <span className="font-headline text-label-md text-on-surface">{t.founderWorkspace.profileCompleteness}</span>
                      <span className="font-headline text-label-md tabular-nums text-on-surface-muted">{completion}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-label={t.founderWorkspace.profileCompleteness} aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-deep-teal" style={{ width: `${completion}%` }} />
                    </div>
                    {completion < 100 && <p className="mt-xs text-label-md text-on-surface-subtle">{t.founderWorkspace.completeProfileHint}</p>}
                  </div>

                  <div className="mt-lg grid grid-cols-2 gap-sm border-y border-outline py-md sm:grid-cols-4">
                    {[
                      [t.founderWorkspace.teamMembers, s.team_count],
                      [t.founderWorkspace.updates, s.update_count],
                      [t.founderWorkspace.openRoles, s.role_count],
                      [t.founderWorkspace.pendingIntros, s.pending_intros],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <p className="font-headline text-title-lg tabular-nums text-on-surface">{value}</p>
                        <p className="truncate text-label-md text-on-surface-subtle">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-lg flex flex-wrap gap-sm">
                    <Link href={`/${lang}/account/startups/${s.id}`} className="btn-primary">{t.founderWorkspace.manage}<ArrowUpRight className="size-4" aria-hidden /></Link>
                    <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#team`} className="btn-ghost"><Users className="size-4" aria-hidden />{t.invite.members}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#deck`} className="btn-ghost"><FileText className="size-4" aria-hidden />{t.deck.title}</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-outline bg-surface p-xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-coral-tint text-coral-text"><Building2 className="size-7" aria-hidden /></div>
          <h2 className="mt-base font-headline text-title-lg text-on-surface">{t.founderWorkspace.emptyTitle}</h2>
          <p className="mx-auto mt-xs max-w-xl text-body-md text-on-surface-muted">{t.founderWorkspace.emptyBody}</p>
          <Link href={`/${lang}/account/startups/new`} className="btn-primary mt-lg"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
        </section>
      )}

      <div className="mt-2xl grid items-start gap-lg lg:grid-cols-2">
        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.inbox}</p>
              <h2 className="section-title">{t.account.intros}</h2>
            </div>
            <span className="chip tabular-nums">{introRequests.length}</span>
          </div>
          {introRequests.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {introRequests.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <p className="font-headline text-label-lg text-on-surface">{item.requester} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                  <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.message}</p>
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPendingIntros}</EmptyState>}
          <Link import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, Building2, FileText, MessageCircle, Plus, Users, BriefcaseBusiness } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate, getDictionary, isLocale, pick } from "@/lib/i18n";
import type { Startup } from "@/lib/data";
import { EmptyState, PageHeader, StartupLogo, VerificationBadge } from "@/components/ui";

export const metadata: Metadata = { robots: { index: false } };

type WorkspaceStartup = Startup & {
  team_count: number;
  update_count: number;
  role_count: number;
  pending_intros: number;
};

export default async function FounderWorkspacePage({ params }: PageProps<"/[lang]/account/founder">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await requireUser(lang);
  const t = getDictionary(lang);
  const startups = db().prepare(`
    SELECT s.*,
      (SELECT COUNT(*) FROM startup_members m WHERE m.startup_id = s.id) AS team_count,
      (SELECT COUNT(*) FROM startup_updates u WHERE u.startup_id = s.id) AS update_count,
      (SELECT COUNT(*) FROM opportunities o WHERE o.startup_id = s.id AND o.category = 'job' AND o.status = 'published' AND o.deadline >= date('now')) AS role_count,
      (SELECT COUNT(*) FROM intro_requests i WHERE i.startup_id = s.id AND i.status = 'pending') AS pending_intros
    FROM startups s WHERE s.owner_id = ? ORDER BY s.created_at DESC
  `).all(user.id) as WorkspaceStartup[];

  const totalPending = startups.reduce((n, s) => n + s.pending_intros, 0);
  const totalTeam = startups.reduce((n, s) => n + s.team_count, 0);
  const totalRoles = startups.reduce((n, s) => n + s.role_count, 0);
  const totalUpdates = startups.reduce((n, s) => n + s.update_count, 0);

  const partnerIntros = db().prepare(`
    SELECT pi.id, pi.status, pi.note, pi.created_at, s.name_en AS startup, q.org_name
    FROM partner_intros pi JOIN startups s ON s.id = pi.startup_id JOIN partner_inquiries q ON q.id = pi.inquiry_id
    WHERE s.owner_id = ? ORDER BY CASE pi.status WHEN 'proposed' THEN 0 ELSE 1 END, pi.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; status: string; note: string | null; created_at: string; startup: string; org_name: string }[];

  const introRequests = db().prepare(`
    SELECT i.id, i.message, i.created_at, u.name AS requester, s.name_en AS startup
    FROM intro_requests i JOIN startups s ON s.id = i.startup_id JOIN users u ON u.id = i.requester_id
    WHERE s.owner_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC LIMIT 6
  `).all(user.id) as { id: number; message: string; created_at: string; requester: string; startup: string }[];

  const workspaceLabel = (status: string) => ({
    proposed: t.founderWorkspace.proposed,
    accepted: t.founderWorkspace.accepted,
    declined: t.founderWorkspace.declined,
    introduced: t.founderWorkspace.introduced,
    closed: t.founderWorkspace.closed,
  } as Record<string, string>)[status] ?? status;

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.founderWorkspace.title} intro={t.founderWorkspace.intro}>
        <Link href={`/${lang}/account#intro-inbox`} className="btn-ghost">{t.founderWorkspace.account}</Link>
      </PageHeader>

      <section className="mb-xl grid gap-sm sm:grid-cols-2 lg:grid-cols-4" aria-label={t.founderWorkspace.overview}>
        {[
          { label: t.founderWorkspace.startups, value: startups.length, icon: Building2 },
          { label: t.founderWorkspace.pendingIntros, value: totalPending, icon: MessageCircle },
          { label: t.founderWorkspace.teamMembers, value: totalTeam, icon: Users },
          { label: t.founderWorkspace.openRoles, value: totalRoles, icon: BriefcaseBusiness },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-outline bg-surface p-lg">
            <div className="flex items-center justify-between gap-sm">
              <span className="text-label-md text-on-surface-subtle">{label}</span>
              <Icon className="size-5 text-coral-text" aria-hidden />
            </div>
            <p className="mt-sm font-headline text-headline-lg tabular-nums text-on-surface">{value}</p>
          </div>
        ))}
      </section>

      {startups.length ? (
        <section aria-labelledby="workspace-startups">
          <div className="mb-base flex flex-wrap items-end justify-between gap-base">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.yourPortfolio}</p>
              <h2 id="workspace-startups" className="section-title">{t.founderWorkspace.manageStartups}</h2>
            </div>
            <Link href={`/${lang}/account/startups/new`} className="btn-primary"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
          </div>
          <div className="grid gap-lg xl:grid-cols-2">
            {startups.map((s) => {
              const checks = [!!s.name_en, !!s.tagline_en, !!s.about_en, !!s.sector, !!s.city, !!s.stage, !!s.team_size, !!s.business_model, !!s.website, !!s.logo, !!s.founded_year];
              const completion = Math.round(checks.filter(Boolean).length / checks.length * 100);
              return (
                <article key={s.id} className="rounded-2xl border border-outline bg-surface p-lg shadow-card">
                  <div className="flex items-start gap-md">
                    <StartupLogo s={s} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-sm">
                        <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
                        <VerificationBadge status={s.verification} lang={lang} />
                      </div>
                      <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
                    </div>
                  </div>

                  <div className="mt-lg">
                    <div className="mb-xs flex items-center justify-between gap-sm">
                      <span className="font-headline text-label-md text-on-surface">{t.founderWorkspace.profileCompleteness}</span>
                      <span className="font-headline text-label-md tabular-nums text-on-surface-muted">{completion}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-subtle" role="progressbar" aria-label={t.founderWorkspace.profileCompleteness} aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-deep-teal" style={{ width: `${completion}%` }} />
                    </div>
                    {completion < 100 && <p className="mt-xs text-label-md text-on-surface-subtle">{t.founderWorkspace.completeProfileHint}</p>}
                  </div>

                  <div className="mt-lg grid grid-cols-2 gap-sm border-y border-outline py-md sm:grid-cols-4">
                    {[
                      [t.founderWorkspace.teamMembers, s.team_count],
                      [t.founderWorkspace.updates, s.update_count],
                      [t.founderWorkspace.openRoles, s.role_count],
                      [t.founderWorkspace.pendingIntros, s.pending_intros],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <p className="font-headline text-title-lg tabular-nums text-on-surface">{value}</p>
                        <p className="truncate text-label-md text-on-surface-subtle">{label}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-lg flex flex-wrap gap-sm">
                    <Link href={`/${lang}/account/startups/${s.id}`} className="btn-primary">{t.founderWorkspace.manage}<ArrowUpRight className="size-4" aria-hidden /></Link>
                    <Link href={`/${lang}/startups/${s.slug}`} className="btn-ghost">{t.common.viewDetails}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#team`} className="btn-ghost"><Users className="size-4" aria-hidden />{t.invite.members}</Link>
                    <Link href={`/${lang}/account/startups/${s.id}#deck`} className="btn-ghost"><FileText className="size-4" aria-hidden />{t.deck.title}</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-outline bg-surface p-xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-coral-tint text-coral-text"><Building2 className="size-7" aria-hidden /></div>
          <h2 className="mt-base font-headline text-title-lg text-on-surface">{t.founderWorkspace.emptyTitle}</h2>
          <p className="mx-auto mt-xs max-w-xl text-body-md text-on-surface-muted">{t.founderWorkspace.emptyBody}</p>
          <Link href={`/${lang}/account/startups/new`} className="btn-primary mt-lg"><Plus className="size-4" aria-hidden />{t.account.addStartup}</Link>
        </section>
      )}

      <div className="mt-2xl grid items-start gap-lg lg:grid-cols-2">
        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.inbox}</p>
              <h2 className="section-title">{t.account.intros}</h2>
            </div>
            <span className="chip tabular-nums">{introRequests.length}</span>
          </div>
          {introRequests.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {introRequests.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <p className="font-headline text-label-lg text-on-surface">{item.requester} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                  <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.message}</p>
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPendingIntros}</EmptyState>}
          <Link 
        </section>

        <section className="rounded-2xl border border-outline bg-surface p-lg">
          <div className="mb-base flex items-center justify-between gap-sm">
            <div>
              <p className="mb-xs font-headline text-label-md uppercase tracking-[.14em] text-coral-text">{t.founderWorkspace.relationships}</p>
              <h2 className="section-title">{t.pintro.mine}</h2>
            </div>
            <span className="chip tabular-nums">{partnerIntros.length}</span>
          </div>
          {partnerIntros.length ? (
            <ul className="flex flex-col divide-y divide-outline">
              {partnerIntros.map((item) => (
                <li key={item.id} className="py-md first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <p className="font-headline text-label-lg text-on-surface">{item.org_name} <span className="text-on-surface-subtle">→</span> {item.startup}</p>
                    <span className="chip">{workspaceLabel(item.status)}</span>
                  </div>
                  {item.note && <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{item.note}</p>}
                  <p className="mt-xs text-label-md text-on-surface-subtle">{formatDate(item.created_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState>{t.founderWorkspace.noPartnerIntros}</EmptyState>}
          <Link 
        </section>
      </div>

      <div className="mt-lg flex flex-wrap items-center justify-between gap-sm rounded-xl bg-panel p-lg">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">{t.founderWorkspace.keepMomentum}</h2>
          <p className="mt-xs text-body-md text-on-surface-muted">{t.founderWorkspace.momentumNote.replace("{updates}", String(totalUpdates))}</p>
        </div>
        <Link href={`/${lang}/startups`} className="btn-teal">{t.founderWorkspace.discoverCommunity}<ArrowUpRight className="size-4" aria-hidden /></Link>
      </div>
    </div>
  );
}
