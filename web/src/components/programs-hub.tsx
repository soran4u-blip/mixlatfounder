"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, Circle, Info, ShieldAlert } from "lucide-react";
import { formatDate, getDictionary, type Locale } from "@/lib/i18n";
import { MEDIA_ITEMS, MENTORS } from "@/lib/programs";
import { requestMentorshipAction } from "@/lib/actions";
import { TolanReveal } from "@/components/motion";

const MAX_OPEN = 2;

// ---------- readiness checklist: a private self-assessment kept in this browser ----------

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
    // Storage can be unavailable (private mode); the checklist then simply doesn't persist.
  }
}

function useStoredList(key: string): [string[], (next: string[]) => void] {
  const list = useSyncExternalStore(subscribeStorage, () => getStoredList(key), () => EMPTY_LIST);
  return [list, (next: string[]) => writeStoredList(key, next)];
}

// ---------- hub ----------

const TABS = ["mentors", "media", "ventures"] as const;
type SubTab = (typeof TABS)[number];

export function ProgramsHub({
  lang,
  user,
  openMentorIds,
}: {
  lang: Locale;
  user: { name: string; email: string } | null;
  openMentorIds: string[];
}) {
  const dict = getDictionary(lang);
  const t = dict.programs;
  const sampleLabel = dict.common.sample;
  const [subTab, setSubTab] = useState<SubTab>("mentors");
  const [expertiseFilter, setExpertiseFilter] = useState<string>("all");
  const [openMentorId, setOpenMentorId] = useState<string | null>(null);
  const [readinessChecked, setReadinessChecked] = useStoredList("mixlat_readiness_v1");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const capReached = openMentorIds.length >= MAX_OPEN;
  const filteredMentors = MENTORS.filter((m) => expertiseFilter === "all" || m.expertise === expertiseFilter);
  const [requestingBefore, requestingAfter = ""] = t.requestingAs.split("{email}");

  // WAI-ARIA tabs: arrow keys move between tabs (mirrored in RTL), Home/End jump to the ends.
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

  const toggleReadinessItem = (id: string) => {
    setReadinessChecked(
      readinessChecked.includes(id) ? readinessChecked.filter((item) => item !== id) : [...readinessChecked, id],
    );
  };

  const tabLabel: Record<SubTab, string> = { mentors: t.tabs.mentors, media: t.tabs.media, ventures: t.tabs.ventures };

  return (
    <div className="pb-2xl">
      <div role="tablist" aria-label={t.tabsLabel} className="flex flex-wrap items-center gap-2 border-b border-outline pb-5">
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
              className={`min-h-10 rounded-full px-5 py-1.5 font-headline text-label-lg transition-colors whitespace-nowrap ${
                selected
                  ? "bg-on-surface text-cream"
                  : "border border-outline bg-surface text-on-surface-muted hover:text-on-surface"
              }`}
            >
              {tabLabel[key]}
            </button>
          );
        })}
      </div>

      {subTab !== "ventures" && (
        <p className="mt-6 flex items-start gap-2 rounded-2xl bg-warning-tint p-4 text-body-md text-warning">
          <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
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
                          <span className="font-medium text-warning"> · {sampleLabel}</span>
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
                          <input id={`${formId}-startup`} name="startup_name" maxLength={120} className="field min-h-10 rounded-xl" />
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
        </div>
      )}

      {subTab === "media" && (
        <div role="tabpanel" id="programs-panel-media" aria-labelledby="programs-tab-media" className="mt-6 grid gap-6 md:grid-cols-3">
          {MEDIA_ITEMS.map((ep, idx) => (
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
                  <div className="mt-5 border-t border-outline pt-4 text-label-md text-on-surface-subtle">
                    <p>
                      {lang === "ar" ? ep.guestOrAuthorAr : ep.guestOrAuthor} · {formatDate(ep.publishedAt, lang)}
                      <span className="font-medium text-warning"> · {sampleLabel}</span>
                    </p>
                    {ep.sponsored && <p className="mt-1 font-semibold text-warning">{t.sponsoredLabel}</p>}
                  </div>
                </div>
              </article>
            </TolanReveal>
          ))}
        </div>
      )}

      {subTab === "ventures" && (
        <div role="tabpanel" id="programs-panel-ventures" aria-labelledby="programs-tab-ventures" className="mt-8 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-outline bg-panel p-5 text-body-md text-on-surface-muted">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
            <p>{t.readinessFirewall}</p>
          </div>

          <div className="rounded-3xl border border-outline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-5">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">{t.readinessTitle}</h2>
                <p className="mt-1 text-label-md text-on-surface-subtle">{t.readinessLocal}</p>
              </div>
              <span className="text-label-lg font-semibold text-on-surface tabular-nums">
                {readinessChecked.length} / {t.readinessItems.length}
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {t.readinessItems.map((item) => {
                const checked = readinessChecked.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleReadinessItem(item.id)}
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
