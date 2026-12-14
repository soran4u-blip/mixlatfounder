import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowUpRight, BadgeCheck, Landmark, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { listVerifiedInvestors } from "@/lib/data";
import { applyInvestorProfileAction } from "@/lib/actions";
import { CITIES, INVESTOR_KINDS, SECTORS, STAGES, label } from "@/lib/taxonomy";
import { first, formMessage } from "@/lib/form-messages";
import { EmptyState, Notice, PageHeader, SampleTag } from "@/components/ui";
import { Field, Select, TextArea } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/investors">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).investors.title } : {};
}

export default async function InvestorsDirectoryPage({ params, searchParams }: PageProps<"/[lang]/investors">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const pickKey = (v: string | undefined, map: Record<string, unknown>) => (v && v in map ? v : undefined);

  const f = {
    q: first(sp.q) ?? "",
    kind: pickKey(first(sp.kind), INVESTOR_KINDS),
    sector: pickKey(first(sp.sector), SECTORS),
    city: pickKey(first(sp.city), CITIES),
  };

  const investors = listVerifiedInvestors(f);
  const myProfile = user
    ? (db().prepare("SELECT * FROM investor_profiles WHERE user_id = ?").get(user.id) as {
        org_name: string; investor_kind: string; thesis_en: string; thesis_ar: string | null;
        sectors_json: string; stages_json: string; cities_json: string; website: string | null;
        evidence: string | null; status: string; review_note: string | null;
      } | undefined)
    : undefined;
  const isVerifiedInvestor = hasRole(user, "investor", "admin");
  const error = formMessage(first(sp.error), lang);

  return (
    <div className="container-page pb-3xl">
      <PageHeader title={t.investors.title} intro={t.investors.intro}>
        {isVerifiedInvestor && (
          <Link href={`/${lang}/account/investor`} className="btn-primary">
            {t.investors.openPortal} <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        )}
      </PageHeader>

      <div className="mb-lg flex items-start gap-sm rounded-xl border border-outline bg-panel p-base text-body-md text-on-surface-muted">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden />
        <p>{t.investors.firewall}</p>
      </div>

      {first(sp.applied) && <div className="mb-lg"><Notice kind="success">{t.investors.pending}</Notice></div>}
      {error && <div className="mb-lg"><Notice kind="error">{error}</Notice></div>}

      <form className="card mb-lg grid gap-base sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_180px_180px_180px_auto]">
        <div>
          <label htmlFor="q" className="label">{t.home.search}</label>
          <input id="q" name="q" defaultValue={f.q} className="field" />
        </div>
        <Select label={t.investors.kind} name="kind" options={INVESTOR_KINDS} lang={lang} defaultValue={f.kind} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.sector} name="sector" options={SECTORS} lang={lang} defaultValue={f.sector} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={f.city} includeEmpty emptyLabel={t.common.all} />
        <button className="btn-primary">{t.common.showResults}</button>
      </form>

      {investors.length ? (
        <div className="grid gap-base md:grid-cols-2">
          {investors.map((inv) => {
            const sectors = JSON.parse(inv.sectors_json) as string[];
            const stages = JSON.parse(inv.stages_json) as string[];
            const cities = JSON.parse(inv.cities_json) as string[];
            return (
              <article key={inv.user_id} className="card flex flex-col justify-between gap-base">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-sm">
                    <div className="flex items-center gap-sm">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-deep-teal">
                        <Landmark className="size-5" aria-hidden />
                      </span>
                      <div>
                        <h2 className="font-headline text-title-md text-on-surface">
                          {inv.org_name} <SampleTag show={inv.is_sample} lang={lang} />
                        </h2>
                        <p className="text-label-md text-on-surface-subtle">
                          {inv.name} · {label(INVESTOR_KINDS, inv.investor_kind, lang)}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-success-tint px-2.5 py-0.5 font-headline text-label-md text-success">
                      <BadgeCheck className="size-3.5" aria-hidden /> {t.investors.verified}
                    </span>
                  </div>
                  <p className="mt-md text-body-md leading-relaxed text-on-surface-muted">{pick(inv, "thesis", lang)}</p>
                  <div className="mt-md flex flex-wrap gap-1.5">
                    {sectors.map((s) => <span key={s} className="chip">{label(SECTORS, s, lang)}</span>)}
                    {stages.map((st) => <span key={st} className="chip">{label(STAGES, st, lang)}</span>)}
                    {cities.map((c) => <span key={c} className="chip">{label(CITIES, c, lang)}</span>)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-sm border-t border-outline pt-sm">
                  {inv.website ? (
                    <a href={inv.website} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-9" dir="ltr">
                      {t.common.website} <ArrowUpRight className="size-4" aria-hidden />
                    </a>
                  ) : <span />}
                  {inv.visibility === "public" && (
                    <Link href={`/${lang}/people/${inv.user_id}`} className="inline-flex min-h-11 items-center font-headline text-label-md text-deep-teal underline underline-offset-4">
                      {t.common.viewDetails}
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState action={<Link href={`/${lang}/investors`} className="btn-teal">{t.common.clearAll}</Link>}>
          {t.investors.empty}
        </EmptyState>
      )}

      <section id="apply-investor" className="card mt-2xl scroll-mt-24">
        <h2 className="font-headline text-headline-md text-deep-teal">{t.investors.applyTitle}</h2>
        <p className="mt-xs text-body-md text-on-surface-muted">{t.investors.applyIntro}</p>

        {myProfile?.status === "pending" && <div className="mt-base"><Notice kind="warning">{t.investors.pending}</Notice></div>}
        {myProfile?.status === "verified" && <div className="mt-base"><Notice kind="success">{t.investors.verified}</Notice></div>}
        {myProfile?.status === "rejected" && (
          <div className="mt-base">
            <Notice kind="error">{t.investors.rejected}{myProfile.review_note ? ` — ${myProfile.review_note}` : ""}</Notice>
          </div>
        )}

        {user ? (
          <form action={applyInvestorProfileAction} className="mt-lg grid gap-base sm:grid-cols-2">
            <input type="hidden" name="lang" value={lang} />
            <Field label={t.investors.orgName} name="org_name" required defaultValue={myProfile?.org_name ?? ""} />
            <Select label={t.investors.kind} name="investor_kind" options={INVESTOR_KINDS} lang={lang} required defaultValue={myProfile?.investor_kind ?? "angel"} />
            <div className="sm:col-span-2">
              <TextArea label={t.investors.thesisEn} name="thesis_en" required rows={3} defaultValue={myProfile?.thesis_en ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <TextArea label={t.investors.thesisAr} name="thesis_ar" dir="rtl" rows={3} defaultValue={myProfile?.thesis_ar ?? ""} />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="label">{t.investors.sectors}</legend>
              <div className="mt-xs flex flex-wrap gap-sm">
                {Object.entries(SECTORS).map(([k, v]) => {
                  const selected = myProfile ? (JSON.parse(myProfile.sectors_json) as string[]).includes(k) : false;
                  return (
                    <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 text-label-md">
                      <input type="checkbox" name="sectors" value={k} defaultChecked={selected} />
                      <span>{v[lang]}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">{t.investors.stages}</legend>
              <div className="mt-xs flex flex-wrap gap-sm">
                {Object.entries(STAGES).map(([k, v]) => {
                  const selected = myProfile ? (JSON.parse(myProfile.stages_json) as string[]).includes(k) : false;
                  return (
                    <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 text-label-md">
                      <input type="checkbox" name="stages" value={k} defaultChecked={selected} />
                      <span>{v[lang]}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">{t.investors.cities}</legend>
              <div className="mt-xs flex flex-wrap gap-sm">
                {Object.entries(CITIES).map(([k, v]) => {
                  const selected = myProfile ? (JSON.parse(myProfile.cities_json) as string[]).includes(k) : false;
                  return (
                    <label key={k} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-outline bg-surface px-3 py-1.5 text-label-md">
                      <input type="checkbox" name="cities" value={k} defaultChecked={selected} />
                      <span>{v[lang]}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <Field label={t.investors.website} name="website" type="url" dir="ltr" defaultValue={myProfile?.website ?? ""} />
            <Field label={t.investors.evidence} name="evidence" required defaultValue={myProfile?.evidence ?? ""} />
            <div className="sm:col-span-2">
              <button className="btn-primary" disabled={!user.email_verified_at}>{t.investors.submit}</button>
            </div>
          </form>
        ) : (
          <div className="mt-base">
            <Link href={`/${lang}/login?next=/${lang}/investors#apply-investor`} className="btn-primary">{t.common.loginRequired}</Link>
          </div>
        )}
      </section>
    </div>
  );
}
