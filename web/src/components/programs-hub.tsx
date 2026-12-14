"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { CalendarClock, CheckCircle2, Circle, ExternalLink, Info, Link2, ShieldAlert, Sparkles } from "lucide-react";
import { formatDate, getDictionary, type Locale } from "@/lib/i18n";
import type { Cohort, MediaItem, Mentor } from "@/lib/programs";
import { CITIES, COHORT_APP_STATUSES, STAGES, label } from "@/lib/taxonomy";
import {
  applyCohortAction,
  cancelMentorshipAction,
  requestMentorshipAction,
  toggleReadinessAction,
} from "@/lib/actions";
import { TolanReveal } from "@/components/motion";

const MAX_OPEN = 2;

export type MentorshipRequestView = {
  id: number;
  mentor_id: string;
  mentor_name_en: string;
  mentor_name_ar: string | null;
  startup_name: string | null;
  topic: string;
  status: string;
  scheduled_at: string | null;
  meeting_url: string | null;
  mentor_note: string | null;
  created_at: string;
};

export type CohortAppView = {
  cohort_id: number;
  status: string;
  startup_name: string;
  note: string | null;
  created_at: string;
};

export type OwnedStartupOption = {
  id: number;
  name_en: string;
  name_ar: string | null;
  city: string;
  stage: string;
};

// ---------- fallback readiness checklist when user has no startups / not signed in ----------
const EMPTY_LIST: string[] = [];
const listCache = new Map<string, { raw: string | null; parsed: string[] }>();

function getStoredList(key: string): string[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(key);
    const cached = listCache.get(key);
    if (cached && cached.raw === raw) return cached.parsed;
    const parsed = raw ? JSON.parse(raw) : EMPTY_LIST;
    const list = Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : EMPTY_LIST;
    listCache.set(key, { raw, parsed: list });
    return list;
  } catch {
    return EMPTY_LIST;
  }
}

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("mixlat-local-store", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("mixlat-local-store", callback);
  };
}

function writeStoredList(key: string, next: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("mixlat-local-store"));
  } catch {
    // Private browsing or quota full
  }
}

function useStoredList(key: string): [string[], (next: string[]) => void] {
  const list = useSyncExternalStore(subscribeStorage, () => getStoredList(key), () => EMPTY_LIST);
  return [list, (next: string[]) => writeStoredList(key, next)];
}

const TABS = ["mentors", "media", "cohorts", "ventures"] as const;
export type SubTab = (typeof TABS)[number];

export function ProgramsHub({
  lang,
  user,
  mentors,
  mediaItems,
  cohorts,
  openMentorIds,
  myRequests,
  myCohortApps,
  ownedStartups,
  readinessByStartup,
  initialTab = "mentors",
  initialStartupId,
}: {
  lang: Locale;
  user: { name: string; email: string } | null;
  mentors: Mentor[];
  mediaItems: MediaItem[];
  cohorts: Cohort[];
  openMentorIds: string[];
  myRequests: MentorshipRequestView[];
  myCohortApps: CohortAppView[];
  ownedStartups: OwnedStartupOption[];
  readinessByStartup: Record<number, string[]>;
  initialTab?: SubTab;
  initialStartupId?: number;
}) {
  const dict = getDictionary(lang);
  const t = dict.programs;
  const sampleLabel = dict.common.sample;
  const [subTab, setSubTab] = useState<SubTab>(initialTab);
  const [expertiseFilter, setExpertiseFilter] = useState<string>("all");
  const [openMentorId, setOpenMentorId] = useState<string | null>(null);
  const [openCohortId, setOpenCohortId] = useState<number | null>(null);
  const [selectedStartupId, setSelectedStartupId] = useState<number>(
    initialStartupId && ownedStartups.some((s) => s.id === initialStartupId)
      ? initialStartupId
      : (ownedStartups[0]?.id ?? 0),
  );
  const [readinessLocal, setReadinessLocal] = useStoredList("mixlat_readiness_v1");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const capReached = openMentorIds.length >= MAX_OPEN;
  const filteredMentors = mentors.filter((m) => expertiseFilter === "all" || m.expertise === expertiseFilter);
  const [requestingBefore, requestingAfter = ""] = t.requestingAs.split("{email}");
  const hasSampleContent = mentors.some((m) => m.isSample) || mediaItems.some((m) => m.isSample) || cohorts.some((c) => c.isSample);
  const cohortAppMap = new Map(myCohortApps.map((a) => [a.cohort_id, a]));

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = lang === "ar" ? "ArrowLeft" : "ArrowRight";
    const backward = lang === "ar" ? "ArrowRight" : "ArrowLeft";
    let next = -1;
    if (e.key === forward) next = (index + 1) % TABS.length;
    else if (e.key === backward) next = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setSubTab(TABS[next]);
    tabRefs.current[next]?.focus();
  };

  const toggleReadinessLocal = (id: string) => {
    setReadinessLocal(
      readinessLocal.includes(id) ? readinessLocal.filter((item) => item !== id) : [...readinessLocal, id],
    );
  };

  const syncedChecks = selectedStartupId > 0 ? (readinessByStartup[selectedStartupId] ?? []) : readinessLocal;
  const tabLabel: Record<SubTab, string> = {
    mentors: t.tabs.mentors,
    media: t.tabs.media,
    cohorts: t.tabs.cohorts,
    ventures: t.tabs.ventures,
  };

  return (
    <div className="pb-2xl">
      <div role="tablist" aria-label={t.tabsLabel} className="-mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto border-b border-outline px-4 pb-5 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map((key, i) => {
          const selected = subTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`programs-tab-${key}`}
              aria-selected={selected}
              aria-controls={`programs-panel-${key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setSubTab(key)}
              onKeyDown={(e) => onTabKeyDown(e, i)}
              className={`min-h-11 shrink-0 rounded-full px-5 py-2 font-headline text-label-lg transition-colors whitespace-nowrap ${
                selected
                  ? "bg-on-surface text-cream"
                  : "border border-outline bg-surface text-on-surface-muted hover:border-on-surface"
              }`}
            >
              {tabLabel[key]}
            </button>
          );
        })}
      </div>

      {hasSampleContent && (subTab === "mentors" || subTab === "media" || subTab === "cohorts") && (
        <p className="mt-5 flex items-start gap-2.5 rounded-2xl border border-outline bg-panel p-4 text-body-md text-on-surface-muted">
          <Info className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
          {t.sampleNote}
        </p>
      )}

      {subTab === "mentors" && (
        <div role="tabpanel" id="programs-panel-mentors" aria-labelledby="programs-tab-mentors" className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="group" aria-label={t.filterLabel} className="flex flex-wrap gap-2">
              {(["all", "legal", "finance", "tech", "operations"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={expertiseFilter === k}
                  onClick={() => setExpertiseFilter(k)}
                  className={`min-h-9 rounded-full border px-4 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    expertiseFilter === k
                      ? "border-on-surface bg-on-surface text-cream"
                      : "border-outline bg-surface text-on-surface-muted hover:border-on-surface"
                  }`}
                >
                  {k === "all" ? t.expertiseAll : t.expertiseLabels[k]}
                </button>
              ))}
            </div>
            {user && (
              <p className="text-label-md font-medium text-on-surface-muted tabular-nums">
                {t.activeCapNote} <strong className="text-on-surface">{openMentorIds.length} / {MAX_OPEN}</strong>
              </p>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {filteredMentors.map((mentor, idx) => {
              const isFormOpen = openMentorId === mentor.id;
              const hasOpenRequest = openMentorIds.includes(mentor.id);
              const formId = `mentor-form-${mentor.id}`;
              return (
                <TolanReveal key={mentor.id} delay={idx * 0.05} className="h-full">
                  <article className="flex h-full flex-col rounded-2xl border border-outline bg-surface p-6">
                    <div className="flex items-start gap-4">
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-cream"
                        style={{ backgroundColor: mentor.brandColor }}
                        aria-hidden="true"
                      >
                        {lang === "ar" ? mentor.initialsAr : mentor.initialsEn}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-headline text-title-md font-semibold text-on-surface">
                          {lang === "ar" ? mentor.nameAr : mentor.nameEn}
                        </h2>
                        <p className="text-label-md text-on-surface-subtle">
                          {lang === "ar" ? mentor.roleAr : mentor.roleEn}
                          {mentor.isSample ? <span className="font-medium text-warning"> · {sampleLabel}</span> : null}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 flex-1 text-body-md text-on-surface-muted">
                      {lang === "ar" ? mentor.bioAr : mentor.bioEn}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">
                      <span className="text-label-md font-medium text-on-surface-subtle">
                        {t.expertiseLabels[mentor.expertise]} · {lang === "ar" ? mentor.availabilityAr : mentor.availabilityEn}
                      </span>
                      {!user ? (
                        <Link
                          href={`/${lang}/login?next=${encodeURIComponent(`/${lang}/programs`)}`}
                          className="btn-ghost min-h-9 px-4 py-1.5 text-xs font-semibold"
                        >
                          {t.signInToRequest}
                        </Link>
                      ) : hasOpenRequest ? (
                        <span className="chip inline-flex items-center gap-1.5 text-success">
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          {t.requestOpen}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={capReached}
                          aria-expanded={isFormOpen}
                          aria-controls={formId}
                          onClick={() => setOpenMentorId(isFormOpen ? null : mentor.id)}
                          className="btn-ghost min-h-9 px-4 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {capReached ? t.capReached : t.requestMentorship}
                        </button>
                      )}
                    </div>

                    {user && isFormOpen && !hasOpenRequest && (
                      <form
                        id={formId}
                        action={requestMentorshipAction}
                        className="mt-4 space-y-3 rounded-2xl border border-outline bg-cream/60 p-4"
                      >
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="mentor_id" value={mentor.id} />
                        <p className="text-label-md text-on-surface-subtle">
                          {requestingBefore.replace("{name}", user.name)}
                          <span dir="ltr">{user.email}</span>
                          {requestingAfter}
                        </p>
                        <div>
                          <label htmlFor={`${formId}-startup`} className="label">{t.startupNamePh}</label>
                          <input
                            id={`${formId}-startup`}
                            name="startup_name"
                            maxLength={120}
                            defaultValue={ownedStartups[0] ? (lang === "ar" && ownedStartups[0].name_ar ? ownedStartups[0].name_ar : ownedStartups[0].name_en) : ""}
                            className="field min-h-10 rounded-xl"
                          />
                        </div>
                        <div>
                          <label htmlFor={`${formId}-topic`} className="label">{t.topicPh}</label>
                          <textarea id={`${formId}-topic`} name="topic" required maxLength={1000} rows={3} className="field rounded-xl" />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="submit" className="btn-primary min-h-10 px-5 text-xs">{t.sendRequest}</button>
                          <button type="button" onClick={() => setOpenMentorId(null)} className="btn-ghost min-h-10 px-5 text-xs">
                            {t.cancel}
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                </TolanReveal>
              );
            })}
          </div>

          {user && myRequests.length > 0 && (
            <section className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="font-headline text-title-md text-on-surface">{t.myRequests}</h2>
              <ul className="mt-4 divide-y divide-outline">
                {myRequests.map((req) => (
                  <li key={req.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-headline text-label-lg text-on-surface">
                          {(lang === "ar" ? req.mentor_name_ar : null) ?? req.mentor_name_en}
                          {req.startup_name ? ` · ${req.startup_name}` : ""}
                        </p>
                        <p className="text-label-md text-on-surface-subtle">{formatDate(req.created_at, lang)}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip">{t.mentorStatuses[req.status] ?? req.status}</span>
                        {(req.status === "open" || req.status === "scheduled") && (
                          <form action={cancelMentorshipAction}>
                            <input type="hidden" name="lang" value={lang} />
                            <input type="hidden" name="id" value={req.id} />
                            <button className="btn-ghost min-h-8 px-3 text-xs">{t.cancelRequest}</button>
                          </form>
                        )}
                      </div>
                    </div>
                    <p className="text-body-md text-on-surface-muted">{req.topic}</p>
                    {(req.scheduled_at || req.meeting_url || req.mentor_note) && (
                      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-panel p-3 text-label-md">
                        {req.scheduled_at && (
                          <span className="flex items-center gap-1.5 text-deep-teal">
                            <CalendarClock className="size-4" aria-hidden /> {t.scheduledFor}: {req.scheduled_at}
                          </span>
                        )}
                        {req.meeting_url && (
                          <a href={req.meeting_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-semibold text-coral-text underline" dir="ltr">
                            <Link2 className="size-4" aria-hidden /> {t.meetingLink}
                          </a>
                        )}
                        {req.mentor_note && (
                          <span className="text-on-surface-muted">{t.mentorNote}: {req.mentor_note}</span>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {subTab === "media" && (
        <div role="tabpanel" id="programs-panel-media" aria-labelledby="programs-tab-media" className="mt-6 grid gap-6 md:grid-cols-3">
          {mediaItems.map((ep, idx) => (
            <TolanReveal key={ep.id} delay={idx * 0.06} className="h-full">
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-outline bg-surface">
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-outline bg-panel">
                  <Image src={ep.coverImage} alt="" width={960} height={540} unoptimized className="h-full w-full object-cover" />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-label-md font-semibold text-coral-text">
                      {lang === "ar" ? ep.kindAr : ep.kindEn} · {lang === "ar" ? ep.durationOrReadAr : ep.durationOrRead}
                    </p>
                    <h2 className="mt-2 font-headline text-title-md font-semibold text-on-surface">
                      {lang === "ar" ? ep.titleAr : ep.titleEn}
                    </h2>
                    <p className="mt-2 text-body-md text-on-surface-muted">{lang === "ar" ? ep.summaryAr : ep.summaryEn}</p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-outline pt-4 text-label-md text-on-surface-subtle">
                    <div>
                      <p>{lang === "ar" ? ep.guestOrAuthorAr : ep.guestOrAuthor}</p>
                      <p className="mt-1">
                        {formatDate(ep.publishedAt, lang)}
                        {ep.isSample ? <span className="font-medium text-warning"> · {sampleLabel}</span> : null}
                      </p>
                      {ep.sponsored && (
                        <p className="mt-2 inline-block rounded-md bg-coral-tint px-2 py-0.5 font-semibold text-coral-text">
                          {t.sponsoredLabel}
                        </p>
                      )}
                    </div>
                    {ep.url && (
                      <a href={ep.url} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-9 px-3 text-xs">
                        <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            </TolanReveal>
          ))}
        </div>
      )}

      {subTab === "cohorts" && (
        <div role="tabpanel" id="programs-panel-cohorts" aria-labelledby="programs-tab-cohorts" className="mt-6 space-y-6">
          {cohorts.length === 0 ? (
            <p className="rounded-2xl border border-outline bg-surface p-8 text-center text-body-md text-on-surface-muted">
              {t.cohortsEmpty}
            </p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {cohorts.map((cohort) => {
                const existingApp = cohortAppMap.get(cohort.id);
                const isOpen = openCohortId === cohort.id;
                const partnerName = lang === "ar" ? (cohort.partnerNameAr ?? cohort.partnerNameEn) : cohort.partnerNameEn;
                return (
                  <article key={cohort.id} className="flex flex-col justify-between rounded-2xl border border-outline bg-surface p-6">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-headline text-label-md font-semibold text-coral-text">
                          {label(CITIES, cohort.city, lang)} · {label(STAGES, cohort.stage, lang)}
                        </span>
                        {cohort.isSample ? <span className="chip">{sampleLabel}</span> : null}
                      </div>
                      <h2 className="mt-2 font-headline text-title-md text-on-surface">
                        {lang === "ar" ? cohort.titleAr : cohort.titleEn}
                      </h2>
                      {partnerName && <p className="mt-1 text-label-md text-on-surface-subtle">{partnerName}</p>}
                      <p className="mt-3 text-body-md text-on-surface-muted">
                        {lang === "ar" ? cohort.summaryAr : cohort.summaryEn}
                      </p>
                      <p className="mt-3 text-label-md text-on-surface-subtle">
                        {t.cohortDeadline}: {formatDate(cohort.deadline, lang)}
                        {cohort.startsAt ? ` · ${t.cohortStarts}: ${formatDate(cohort.startsAt, lang)}` : ""}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-outline pt-4">
                      {!user ? (
                        <Link
                          href={`/${lang}/login?next=${encodeURIComponent(`/${lang}/programs?tab=cohorts`)}`}
                          className="btn-ghost min-h-9 px-4 py-1.5 text-xs font-semibold"
                        >
                          {t.signInToRequest}
                        </Link>
                      ) : existingApp ? (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="chip inline-flex items-center gap-1.5 text-success">
                              <CheckCircle2 className="size-4" aria-hidden />
                              {t.cohortApplied}: {existingApp.startup_name}
                            </span>
                            <span className="chip">{label(COHORT_APP_STATUSES, existingApp.status, lang)}</span>
                          </div>
                          {existingApp.note && (
                            <p className="text-label-md text-on-surface-muted">{existingApp.note}</p>
                          )}
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenCohortId(isOpen ? null : cohort.id)}
                            className="btn-primary min-h-9 px-4 py-1.5 text-xs"
                          >
                            <Sparkles className="size-4" aria-hidden /> {t.applyCohort}
                          </button>

                          {isOpen && (
                            <form action={applyCohortAction} className="mt-4 space-y-3 rounded-2xl border border-outline bg-cream/60 p-4">
                              <input type="hidden" name="lang" value={lang} />
                              <input type="hidden" name="cohort_id" value={cohort.id} />
                              {ownedStartups.length > 0 && (
                                <div>
                                  <label htmlFor={`c-st-${cohort.id}`} className="label">{t.cohortStartup}</label>
                                  <select id={`c-st-${cohort.id}`} name="startup_id" className="field min-h-10 rounded-xl" defaultValue={ownedStartups[0].id}>
                                    <option value="">{t.cohortCustomStartup}</option>
                                    {ownedStartups.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {lang === "ar" && s.name_ar ? s.name_ar : s.name_en}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                              <div>
                                <label htmlFor={`c-name-${cohort.id}`} className="label">{t.cohortCustomStartup}</label>
                                <input
                                  id={`c-name-${cohort.id}`}
                                  name="startup_name"
                                  maxLength={120}
                                  required={ownedStartups.length === 0}
                                  defaultValue={ownedStartups[0]?.name_en ?? ""}
                                  className="field min-h-10 rounded-xl"
                                />
                              </div>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label htmlFor={`c-stage-${cohort.id}`} className="label">{dict.common.stage}</label>
                                  <select id={`c-stage-${cohort.id}`} name="stage" defaultValue={ownedStartups[0]?.stage ?? cohort.stage} className="field min-h-10 rounded-xl">
                                    {Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <label htmlFor={`c-city-${cohort.id}`} className="label">{dict.common.city}</label>
                                  <select id={`c-city-${cohort.id}`} name="city" defaultValue={ownedStartups[0]?.city ?? cohort.city} className="field min-h-10 rounded-xl">
                                    {Object.entries(CITIES).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
                                  </select>
                                </div>
                              </div>
                              <div>
                                <label htmlFor={`c-trac-${cohort.id}`} className="label">{t.cohortTraction}</label>
                                <input id={`c-trac-${cohort.id}`} name="traction" maxLength={400} className="field min-h-10 rounded-xl" />
                              </div>
                              <div>
                                <label htmlFor={`c-pitch-${cohort.id}`} className="label">{t.cohortPitch}</label>
                                <textarea id={`c-pitch-${cohort.id}`} name="pitch" required maxLength={2000} rows={3} className="field rounded-xl" />
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <button type="submit" className="btn-primary min-h-10 px-5 text-xs">{t.cohortSubmit}</button>
                                <button type="button" onClick={() => setOpenCohortId(null)} className="btn-ghost min-h-10 px-5 text-xs">{t.cancel}</button>
                              </div>
                            </form>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === "ventures" && (
        <div
          role="tabpanel"
          id="programs-panel-ventures"
          aria-labelledby="programs-tab-ventures"
          className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.15fr]"
        >
          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-outline bg-surface">
              <Image
                src="/images/mixlat_hub_architecture_1796931697258.webp"
                alt={t.hubAlt}
                width={1000}
                height={560}
                unoptimized
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="p-6">
                <h2 className="font-headline text-title-md font-semibold text-on-surface">{t.readinessTitle}</h2>
                <p className="mt-2 flex items-start gap-2.5 rounded-xl bg-panel p-4 text-body-md text-on-surface-muted">
                  <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
                  <span>{t.readinessFirewall}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-outline bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-headline text-title-md font-semibold text-on-surface">{t.readinessTitle}</h3>
                <p className="mt-1 text-label-md text-on-surface-subtle">
                  {selectedStartupId > 0 ? t.readinessSynced : t.readinessLocal}
                </p>
              </div>
              <span className="font-headline text-title-md font-semibold text-on-surface tabular-nums">
                {syncedChecks.length} / {t.readinessItems.length}
              </span>
            </div>

            {ownedStartups.length > 0 && (
              <div className="mt-4">
                <label htmlFor="readiness-startup" className="label">{t.readinessStartup}</label>
                <select
                  id="readiness-startup"
                  value={selectedStartupId}
                  onChange={(e) => setSelectedStartupId(Number(e.target.value))}
                  className="field min-h-10 rounded-xl"
                >
                  {ownedStartups.map((s) => (
                    <option key={s.id} value={s.id}>
                      {lang === "ar" && s.name_ar ? s.name_ar : s.name_en}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-6 space-y-3">
              {t.readinessItems.map((item) => {
                const checked = syncedChecks.includes(item.id);
                if (selectedStartupId > 0) {
                  return (
                    <form key={item.id} action={toggleReadinessAction}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="startup_id" value={selectedStartupId} />
                      <input type="hidden" name="item_id" value={item.id} />
                      <input type="hidden" name="back" value={`/${lang}/programs?tab=ventures&startup=${selectedStartupId}`} />
                      <button
                        type="submit"
                        aria-pressed={checked}
                        className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-start transition-colors ${
                          checked ? "border-on-surface bg-cream/80" : "border-outline bg-surface hover:border-outline-strong"
                        }`}
                      >
                        {checked ? (
                          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
                        ) : (
                          <Circle className="mt-0.5 size-5 shrink-0 text-outline-strong" aria-hidden="true" />
                        )}
                        <div>
                          <p className="text-label-lg font-semibold text-on-surface">{item.title}</p>
                          <p className="mt-1 text-label-md text-on-surface-muted">{item.detail}</p>
                        </div>
                      </button>
                    </form>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleReadinessLocal(item.id)}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-start transition-colors ${
                      checked ? "border-on-surface bg-cream/80" : "border-outline bg-surface hover:border-outline-strong"
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 size-5 shrink-0 text-outline-strong" aria-hidden="true" />
                    )}
                    <div>
                      <p className="text-label-lg font-semibold text-on-surface">{item.title}</p>
                      <p className="mt-1 text-label-md text-on-surface-muted">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
