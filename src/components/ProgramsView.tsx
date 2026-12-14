import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Circle, Info, ShieldAlert, UserCheck } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import { CITIES, MEDIA_KINDS, MENTOR_EXPERTISE, txLabel } from "../data/taxonomy";
import { formatLocalizedDate } from "../utils/format";
import { TOLAN_EASE, TolanReveal } from "./TolansMotion";

export function ProgramsView() {
  const {
    lang,
    mentors,
    mediaEpisodes,
    mentorshipRequests,
    readinessChecked,
    requestMentorship,
    toggleReadinessItem,
    setActiveTab,
    setWorkspaceSubTab,
  } = useEcosystem();
  const t = getDict(lang);

  const [subTab, setSubTab] = useState<"mentors" | "media" | "ventures">("mentors");
  const [expertiseFilter, setExpertiseFilter] = useState("all");
  const [openMentorId, setOpenMentorId] = useState<string | null>(null);
  const [founderName, setFounderName] = useState("");
  const [startupName, setStartupName] = useState("");
  const [founderEmail, setFounderEmail] = useState("");
  const [topic, setTopic] = useState("");
  const [mentorMsg, setMentorMsg] = useState<string | null>(null);

  const activeCount = mentorshipRequests.filter((r) => r.status === "active").length;
  const capReached = activeCount >= 2;

  const filteredMentors = useMemo(() => {
    if (expertiseFilter === "all") return mentors;
    return mentors.filter((m) => m.expertise === expertiseFilter);
  }, [mentors, expertiseFilter]);

  const handleRequestMentor = (e: React.FormEvent, mentorId: string) => {
    e.preventDefault();
    if (!founderName.trim() || !topic.trim() || !founderEmail.includes("@")) return;
    const ok = requestMentorship({
      mentorId,
      founderName: founderName.trim(),
      founderEmail: founderEmail.trim(),
      startupName: startupName.trim() || "Independent",
      topic: topic.trim(),
    });
    if (ok) {
      setMentorMsg(t.programs.mentorshipRequested);
      setOpenMentorId(null);
      setFounderName("");
      setStartupName("");
      setFounderEmail("");
      setTopic("");
    }
  };

  const tabs = [
    { key: "mentors" as const, label: t.programs.tabs.mentors },
    { key: "media" as const, label: t.programs.tabs.media },
    { key: "ventures" as const, label: t.programs.tabs.ventures },
  ];

  const completedCount = readinessChecked.length;
  const totalReadiness = t.programs.readinessItems.length;

  const initialsOf = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
          {t.programs.title}
        </h1>
        <p className="mt-3 text-base text-ink-muted sm:text-lg">{t.programs.intro}</p>
      </div>

      {/* Sub-module Segmented Tabs with WAI-ARIA tablist semantics */}
      <div
        role="tablist"
        aria-label={t.programs.tabsLabel}
        className="mt-8 flex flex-wrap gap-1 rounded-2xl border border-outline bg-surface p-1.5 w-fit"
      >
        {tabs.map((item) => {
          const active = subTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(item.key)}
              className={`relative rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? "text-cream" : "text-ink-muted hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="programs-subtab-pill"
                  transition={{ duration: 0.2, ease: TOLAN_EASE }}
                  className="absolute inset-0 rounded-xl bg-ink"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* MENTORS TAB */}
      {subTab === "mentors" && (
        <div role="tabpanel" className="mt-8 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-outline bg-panel/70 px-4 py-3 text-xs text-ink-muted">
            <Info className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
            <p>{t.programs.sampleNote}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="group" aria-label={t.programs.filterLabel} className="flex flex-wrap gap-2">
              {["all", ...Object.keys(MENTOR_EXPERTISE)].map((k) => {
                const pressed = expertiseFilter === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setExpertiseFilter(k)}
                    className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      pressed
                        ? "border-ink bg-ink text-cream"
                        : "border-outline bg-surface text-ink-muted hover:border-ink"
                    }`}
                  >
                    {k === "all" ? t.opportunities.allCategories : txLabel(MENTOR_EXPERTISE, k, lang)}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-medium text-ink-muted tabular-nums">
                {t.programs.activeCapNote} <strong className="text-ink">{activeCount} / 2</strong>
              </p>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceSubTab("intros");
                    setActiveTab("workspace");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="text-xs font-semibold text-coral-text underline-offset-4 hover:underline whitespace-nowrap"
                >
                  {t.programs.manageRequests}
                </button>
              )}
            </div>
          </div>

          {mentorMsg && (
            <div role="status" className="rounded-2xl bg-success-tint p-4 text-sm font-medium text-success">
              {mentorMsg}
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {filteredMentors.map((mentor, idx) => {
              const isFormOpen = openMentorId === mentor.id;
              const displayName = lang === "ar" ? mentor.nameAr : mentor.nameEn;
              return (
                <TolanReveal key={mentor.id} delay={idx * 0.05}>
                  <article className="flex h-full flex-col justify-between rounded-2xl border border-outline bg-surface p-6">
                    <div>
                      <div className="flex items-start gap-4">
                        <span
                          className="flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-cream"
                          style={{ backgroundColor: mentor.brandColor }}
                          aria-hidden="true"
                        >
                          {initialsOf(displayName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="text-lg font-semibold text-ink">{displayName}</h2>
                          <p className="text-xs text-ink-subtle">
                            {lang === "ar" ? mentor.roleAr : mentor.roleEn}
                          </p>
                        </div>
                      </div>

                      <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                        {lang === "ar" ? mentor.bioAr : mentor.bioEn}
                      </p>
                    </div>

                    <div>
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4 text-xs">
                        <span className="font-medium text-ink-subtle">
                          {txLabel(MENTOR_EXPERTISE, mentor.expertise, lang)} ·{" "}
                          {txLabel(CITIES, mentor.city, lang)} ·{" "}
                          {lang === "ar" ? mentor.availabilityAr : mentor.availabilityEn}
                        </span>

                        <button
                          type="button"
                          disabled={capReached}
                          onClick={() => {
                            setMentorMsg(null);
                            setOpenMentorId(isFormOpen ? null : mentor.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-ink-muted disabled:opacity-45 whitespace-nowrap"
                        >
                          <UserCheck className="size-3.5" aria-hidden="true" />
                          {capReached ? t.programs.capReached : t.programs.requestMentorship}
                        </button>
                      </div>

                      {isFormOpen && !capReached && (
                        <form
                          onSubmit={(e) => handleRequestMentor(e, mentor.id)}
                          className="mt-4 space-y-2.5 rounded-2xl bg-panel p-4"
                        >
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <input
                              required
                              value={founderName}
                              onChange={(e) => setFounderName(e.target.value)}
                              placeholder={t.directory.introFormName}
                              aria-label={t.directory.introFormName}
                              className="h-10 rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
                            />
                            <input
                              value={startupName}
                              onChange={(e) => setStartupName(e.target.value)}
                              placeholder={t.ui.startupNamePh}
                              aria-label={t.ui.startupNamePh}
                              className="h-10 rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
                            />
                          </div>
                          <input
                            required
                            type="email"
                            value={founderEmail}
                            onChange={(e) => setFounderEmail(e.target.value)}
                            placeholder={t.directory.introFormEmail}
                            aria-label={t.directory.introFormEmail}
                            className="h-10 w-full rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
                          />
                          <input
                            required
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder={t.ui.topicPh}
                            aria-label={t.ui.topicPh}
                            className="h-10 w-full rounded-xl border border-outline-strong/60 bg-surface px-3 text-sm text-ink"
                          />
                          <button
                            type="submit"
                            className="rounded-full bg-ink px-5 py-2 text-xs font-semibold text-cream"
                          >
                            {t.programs.requestMentorship}
                          </button>
                        </form>
                      )}
                    </div>
                  </article>
                </TolanReveal>
              );
            })}
          </div>
        </div>
      )}

      {/* MEDIA & TOOLKITS TAB */}
      {subTab === "media" && (
        <div role="tabpanel" className="mt-8 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-outline bg-panel/70 px-4 py-3 text-xs text-ink-muted">
            <Info className="mt-0.5 size-4 shrink-0 text-ink-subtle" aria-hidden="true" />
            <p>{t.programs.sampleNote}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {mediaEpisodes.map((ep, idx) => (
              <TolanReveal key={ep.id} delay={idx * 0.06}>
                <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-outline bg-surface">
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-outline bg-panel">
                    <img
                      loading="lazy"
                      decoding="async"
                      src={ep.coverImage}
                      alt={lang === "ar" ? ep.titleAr : ep.titleEn}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <p className="text-xs font-semibold text-coral-text">
                        {txLabel(MEDIA_KINDS, ep.kind, lang)} · {ep.durationOrRead}
                      </p>
                      <h2 className="mt-2 text-lg font-semibold leading-snug text-ink">
                        {lang === "ar" ? ep.titleAr : ep.titleEn}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                        {lang === "ar" ? ep.summaryAr : ep.summaryEn}
                      </p>
                    </div>
                    <div className="mt-5 border-t border-outline pt-4 text-xs text-ink-subtle">
                      <p>
                        {ep.guestOrAuthor} ·{" "}
                        <span className="tabular-nums">
                          {formatLocalizedDate(ep.publishedAt, lang)}
                        </span>
                      </p>
                      {ep.sponsored && (
                        <p className="mt-1 font-semibold text-warning">{t.programs.sponsoredLabel}</p>
                      )}
                    </div>
                  </div>
                </article>
              </TolanReveal>
            ))}
          </div>
        </div>
      )}

      {/* VENTURES / INVESTMENT READINESS TAB */}
      {subTab === "ventures" && (
        <div role="tabpanel" className="mt-8 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-outline bg-panel p-5 text-sm text-ink-muted">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
            <p>{t.programs.readinessFirewall}</p>
          </div>

          <div className="rounded-3xl border border-outline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-5">
              <div>
                <h2 className="text-2xl font-semibold text-ink">{t.programs.readinessTitle}</h2>
                <p className="mt-1 text-xs text-ink-subtle">{t.programs.readinessLocal}</p>
              </div>
              <span className="text-sm font-semibold text-ink tabular-nums">
                {completedCount} / {totalReadiness}
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {t.programs.readinessItems.map((item) => {
                const checked = readinessChecked.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleReadinessItem(item.id)}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-start transition-colors ${
                      checked
                        ? "border-ink bg-cream/80"
                        : "border-outline bg-surface hover:border-outline-strong"
                    }`}
                  >
                    {checked ? (
                      <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 size-5 shrink-0 text-outline-strong" aria-hidden="true" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink">{item.title}</p>
                      <p className="mt-1 text-xs text-ink-muted">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
