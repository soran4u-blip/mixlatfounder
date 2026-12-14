import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Bookmark, CheckCircle2, Download, Mail, MessageSquare, Plus, QrCode, ShieldCheck, TrendingUp } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import {
  BUSINESS_MODELS,
  CITIES,
  EVENT_FORMATS,
  EVENT_TYPES,
  INQUIRY_KINDS,
  OPPORTUNITY_CATEGORIES,
  PARTNER_KINDS,
  RAISE_INSTRUMENTS,
  RAISE_ROUNDS,
  SECTORS,
  STAGES,
  TEAM_SIZES,
  txLabel,
} from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { daysUntilDeadline, downloadTextFile, formatLocalizedDate, isOpenOpportunity, isUpcomingEvent } from "../utils/format";
import { EventCard, OpportunityCard } from "./EcosystemCards";
import { QrMatrix } from "./QrPass";
import { TOLAN_EASE, TolanReveal } from "./TolansMotion";

export function EventsView({ onSelectEvent }: { onSelectEvent: (e: EventItem) => void }) {
  const { lang, events } = useEcosystem();
  const t = getDict(lang);

  const [typeFilter, setTypeFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");

  const filtered = useMemo(() => {
    return [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).filter((ev) => {
      if (!isUpcomingEvent(ev)) return false;
      if (typeFilter !== "all" && ev.type !== typeFilter) return false;
      if (formatFilter !== "all" && ev.format !== formatFilter) return false;
      return true;
    });
  }, [events, typeFilter, formatFilter]);

  const featured = typeFilter === "all" && formatFilter === "all" ? filtered[0] : undefined;
  const remaining = featured ? filtered.slice(1) : filtered;
  const loc = lang === "ar" ? "ar-IQ" : "en-GB";

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
          {t.events.title}
        </h1>
        <p className="mt-3 text-base text-ink-muted sm:text-lg">{t.events.intro}</p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-outline bg-surface p-1.5 sm:w-fit sm:flex-wrap">
          {["all", ...Object.keys(EVENT_TYPES)].map((k) => {
            const active = typeFilter === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={`relative min-h-9 shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active ? "text-cream" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="event-type-pill"
                    transition={{ duration: 0.2, ease: TOLAN_EASE }}
                    className="absolute inset-0 rounded-xl bg-ink"
                  />
                )}
                <span className="relative z-10">
                  {k === "all" ? t.events.allTypes : txLabel(EVENT_TYPES, k, lang)}
                </span>
              </button>
            );
          })}
        </div>

        <select
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value)}
          aria-label={t.events.allFormats}
          className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
        >
          <option value="all">{t.events.allFormats}</option>
          {Object.entries(EVENT_FORMATS).map(([k, v]) => (
            <option key={k} value={k}>
              {v[lang]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl border border-dashed border-outline-strong bg-surface p-12 text-center">
          <p className="text-base text-ink-muted">{t.events.empty}</p>
          {(typeFilter !== "all" || formatFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setTypeFilter("all");
                setFormatFilter("all");
              }}
              className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream"
            >
              {t.directory.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {featured && (
            <button
              type="button"
              onClick={() => onSelectEvent(featured)}
              className="group grid w-full gap-6 rounded-3xl border border-outline bg-surface p-6 text-start transition-colors hover:border-outline-strong/60 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center"
            >
              <div className="flex items-center gap-4 lg:block">
                <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-panel text-ink tabular-nums">
                  <span className="text-xs font-semibold text-coral-text">
                    {new Intl.DateTimeFormat(loc, { month: "short" }).format(new Date(featured.startsAt))}
                  </span>
                  <span className="text-2xl font-bold leading-none">
                    {new Intl.DateTimeFormat(loc, { day: "numeric" }).format(new Date(featured.startsAt))}
                  </span>
                </div>
                <div className="lg:hidden">
                  <p className="text-xs font-semibold text-coral-text">
                    {[
                      txLabel(EVENT_TYPES, featured.type, lang),
                      featured.city === "online" && featured.format === "online"
                        ? txLabel(CITIES, featured.city, lang)
                        : txLabel(EVENT_FORMATS, featured.format, lang),
                    ].join(" · ")}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {formatLocalizedDate(featured.startsAt, lang, { dateStyle: "full" })}
                  </p>
                </div>
              </div>

              <div className="min-w-0">
                <div className="hidden flex-wrap items-center gap-2 lg:flex">
                  <span className="text-xs font-semibold text-coral-text">{t.events.nextUp}</span>
                  <span className="text-xs text-ink-muted">
                    {[
                      txLabel(EVENT_TYPES, featured.type, lang),
                      txLabel(CITIES, featured.city, lang),
                      featured.city === "online" && featured.format === "online"
                        ? null
                        : txLabel(EVENT_FORMATS, featured.format, lang),
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </div>
                <h2 className="mt-1 text-2xl font-semibold text-ink group-hover:underline group-hover:underline-offset-4 [text-wrap:balance]">
                  {lang === "ar" ? featured.titleAr : featured.titleEn}
                </h2>
                <p className="mt-2 max-w-[48rem] text-sm leading-relaxed text-ink-muted">
                  {lang === "ar" ? featured.summaryAr : featured.summaryEn}
                </p>
                <p className="mt-3 text-xs font-medium text-ink-subtle tabular-nums">
                  {formatLocalizedDate(featured.startsAt, lang, { dateStyle: "full" })} · {txLabel(CITIES, featured.city, lang)}
                </p>
              </div>
            </button>
          )}

          {remaining.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2">
              {remaining.map((ev) => (
                <EventCard key={ev.id} event={ev} onSelect={onSelectEvent} showImage={Boolean(ev.coverImage)} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function OpportunitiesView({
  onSelectOpportunity,
  onOpenSubmitModal,
}: {
  onSelectOpportunity: (o: Opportunity) => void;
  onOpenSubmitModal: () => void;
}) {
  const {
    lang,
    opportunities,
    oppCategoryFilter: cat,
    setOppCategoryFilter: setCat,
    oppWindowFilter: windowDays,
    setOppWindowFilter: setWindowDays,
  } = useEcosystem();
  const t = getDict(lang);

  const filtered = useMemo(() => {
    return opportunities.filter((op) => {
      if (!isOpenOpportunity(op)) return false;
      if (cat !== "all" && op.category !== cat) return false;
      if (windowDays !== "all" && daysUntilDeadline(op.deadline) > Number(windowDays)) return false;
      return true;
    });
  }, [opportunities, cat, windowDays]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
            {t.opportunities.title}
          </h1>
          <p className="mt-3 text-base text-ink-muted sm:text-lg">{t.opportunities.intro}</p>
        </div>
        <button
          type="button"
          onClick={onOpenSubmitModal}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream hover:bg-ink-muted whitespace-nowrap"
        >
          <Plus className="size-4" aria-hidden="true" />
          {t.opportunities.submitCta}
        </button>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-outline bg-surface p-1.5 sm:w-fit sm:flex-wrap">
          {["all", ...Object.keys(OPPORTUNITY_CATEGORIES)].map((k) => {
            const active = cat === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setCat(k)}
                className={`relative min-h-9 shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active ? "text-cream" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="opp-cat-pill"
                    transition={{ duration: 0.2, ease: TOLAN_EASE }}
                    className="absolute inset-0 rounded-xl bg-ink"
                  />
                )}
                <span className="relative z-10">
                  {k === "all"
                    ? t.opportunities.allCategories
                    : txLabel(OPPORTUNITY_CATEGORIES, k, lang)}
                </span>
              </button>
            );
          })}
        </div>

        <select
          value={windowDays}
          aria-label={t.ui.sel.windowDays}
          onChange={(e) => setWindowDays(e.target.value as "all" | "7" | "30")}
          className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
        >
          <option value="all">{t.opportunities.closingAny}</option>
          <option value="7">{t.opportunities.closing7}</option>
          <option value="30">{t.opportunities.closing30}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl border border-dashed border-outline-strong bg-surface p-12 text-center">
          <p className="text-base text-ink-muted">{t.opportunities.empty}</p>
          {(cat !== "all" || windowDays !== "all") && (
            <button
              type="button"
              onClick={() => {
                setCat("all");
                setWindowDays("all");
              }}
              className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream"
            >
              {t.directory.resetFilters}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((op) => (
            <OpportunityCard key={op.id} opp={op} onSelect={onSelectOpportunity} />
          ))}
        </div>
      )}
    </section>
  );
}

export function PartnersView() {
  const { lang, partners, submitPartnerInquiry } = useEcosystem();
  const t = getDict(lang);

  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState("sponsorship");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [hubImgErr, setHubImgErr] = useState(false);

  const handleInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !contactName.trim() || !email.includes("@")) return;
    submitPartnerInquiry({
      orgName: orgName.trim(),
      contactName: contactName.trim(),
      email: email.trim(),
      kind,
      message: message.trim(),
    });
    setSent(true);
    setOrgName("");
    setContactName("");
    setEmail("");
    setMessage("");
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
            {t.partners.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted sm:text-lg">
            {t.partners.intro}
          </p>
        </div>
        <div className="lg:col-span-6">
          <div className="aspect-[16/9] overflow-hidden rounded-3xl border border-outline bg-panel">
            {!hubImgErr ? (
              <img
                loading="lazy"
                decoding="async"
                src="/src/assets/images/mixlat_hub_architecture_1796931697258.webp"
                alt={t.ui.hubAlt}
                referrerPolicy="no-referrer"
                onError={() => setHubImgErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-ink-muted">
                {t.partners.title}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {/* Partners appear publicly only after written consent (plan §4.1). */}
        {partners.filter((pt) => pt.consentSigned).map((pt, idx) => (
          <TolanReveal key={pt.id} delay={idx * 0.06}>
            <div className="flex h-full flex-col justify-between rounded-2xl border border-outline bg-surface p-6">
              <div>
                <div className="flex items-center gap-3.5">
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-cream"
                    style={{ backgroundColor: pt.brandColor }}
                    aria-hidden="true"
                  >
                    {pt.nameEn.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-ink">
                      {lang === "ar" ? pt.nameAr : pt.nameEn}
                    </h2>
                    <p className="text-xs text-ink-subtle">
                      {txLabel(PARTNER_KINDS, pt.kind, lang)} · {txLabel(CITIES, pt.city, lang)}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">
                  {lang === "ar" ? pt.summaryAr : pt.summaryEn}
                </p>
              </div>
              {pt.consentSigned && (
                <p className="mt-5 flex items-center gap-1.5 border-t border-outline pt-4 text-xs font-medium text-success">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  {t.partners.consentVerified}
                </p>
              )}
            </div>
          </TolanReveal>
        ))}
      </div>

      <div className="mt-16 rounded-3xl border border-outline bg-panel p-8 sm:p-10">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold text-ink">{t.partners.inquiryTitle}</h2>
          <p className="mt-2 text-sm text-ink-muted">{t.partners.inquiryIntro}</p>
        </div>

        {sent ? (
          <div className="mt-6 rounded-2xl bg-success-tint p-5 text-sm font-medium text-success">
            {t.partners.inquirySuccess}
          </div>
        ) : (
          <form onSubmit={handleInquiry} className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
            <input
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder={t.partners.orgName}
              aria-label={t.partners.orgName}
              className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
            />
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder={t.partners.contactName}
              aria-label={t.partners.contactName}
              className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.partners.email}
              aria-label={t.partners.email}
              className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              aria-label={t.partners.kind}
              className="h-11 rounded-xl border border-outline-strong/60 bg-surface px-4 text-sm text-ink"
            >
              {Object.entries(INQUIRY_KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v[lang]}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.partners.message}
              aria-label={t.partners.message}
              className="rounded-xl border border-outline-strong/60 bg-surface p-4 text-sm text-ink sm:col-span-2"
            />
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-cream hover:bg-ink-muted"
              >
                {t.partners.submitInquiry}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

export function AboutView() {
  const { lang } = useEcosystem();
  const t = getDict(lang);

  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-8">
      <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
        {t.about.title}
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">{t.about.intro}</p>

      <div className="mt-14">
        <h2 className="text-2xl font-semibold text-ink">{t.about.missionTitle}</h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {t.about.layers.map((layer) => (
            <div key={layer.title} className="rounded-2xl border border-outline bg-surface p-6">
              <h3 className="text-base font-semibold text-ink">{layer.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{layer.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-14 grid gap-6 md:grid-cols-2">
        <div className="rounded-3xl border border-outline bg-surface p-7">
          <h2 className="text-xl font-semibold text-ink">{t.about.notTitle}</h2>
          <ul className="mt-4 space-y-3 text-sm text-ink-muted">
            {t.about.notList.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-coral" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl bg-panel p-7">
          <h2 className="text-xl font-semibold text-ink">{t.about.privacyTitle}</h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-muted">{t.about.privacyBody}</p>
        </div>
      </div>
    </section>
  );
}

export function WorkspaceView({
  onSelectStartup,
}: {
  onSelectStartup?: (s: Startup) => void;
}) {
  const {
    lang,
    startups,
    events,
    opportunities,
    mentors,
    tickets,
    intros,
    mentorshipRequests,
    inquiries,
    outbox,
    auditLog,
    submitStartup,
    updateStartup,
    addStartupUpdate,
    addStartupMember,
    removeStartupMember,
    verifyStartup,
    publishOpportunity,
    decideIntroRequest,
    updateMentorshipStatus,
    checkInTicket,
    checkInByCode,
    deleteSampleData,
    eraseMyData,
    applications,
    deckLinks,
    revokeWatermarkedDeckLink,
    watchlistIds,
    toggleWatchlist,
    investorProfile,
    setInvestorProfile,
    workspaceSubTab: tab,
    setWorkspaceSubTab: setTab,
    setActiveTab,
  } = useEcosystem();
  const t = getDict(lang);

  const [founderSubTab, setFounderSubTab] = useState<"new" | "manage">("new");

  // Startup submission state
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [taglineEn, setTaglineEn] = useState("");
  const [aboutEn, setAboutEn] = useState("");
  const [sector, setSector] = useState("fintech");
  const [city, setCity] = useState("baghdad");
  const [stage, setStage] = useState("mvp");
  const [model, setModel] = useState("b2b");
  const [teamSize, setTeamSize] = useState("1-5");
  const [website, setWebsite] = useState("");
  const [founderName, setFounderName] = useState("");
  const [newRaising, setNewRaising] = useState(false);
  const [newRaiseRound, setNewRaiseRound] = useState("pre_seed");
  const [newRaiseInstrument, setNewRaiseInstrument] = useState("safe");
  const [newDocNote, setNewDocNote] = useState("");
  const [startupSaved, setStartupSaved] = useState(false);

  // Founder Studio — manage existing startup state
  const [managedId, setManagedId] = useState<string>(() => startups[0]?.id ?? "");
  const managedStartup = startups.find((s) => s.id === managedId) ?? startups[0];

  const [editTagline, setEditTagline] = useState("");
  const [editAbout, setEditAbout] = useState("");
  const [editStage, setEditStage] = useState("mvp");
  const [editWebsite, setEditWebsite] = useState("");
  const [editRaising, setEditRaising] = useState(false);
  const [editRound, setEditRound] = useState("seed");
  const [editInstrument, setEditInstrument] = useState("safe");
  const [editTraction, setEditTraction] = useState("");
  const [editDeckUrl, setEditDeckUrl] = useState("");
  const [editDocNote, setEditDocNote] = useState("");
  const [editNotice, setEditNotice] = useState<string | null>(null);

  const [milestoneText, setMilestoneText] = useState("");
  const [memberName, setMemberName] = useState("");
  const [memberRole, setMemberRole] = useState("");

  useEffect(() => {
    if (!managedStartup) return;
    setEditTagline(managedStartup.taglineEn);
    setEditAbout(managedStartup.aboutEn);
    setEditStage(managedStartup.stage);
    setEditWebsite(managedStartup.website);
    setEditRaising(managedStartup.fundraising === "raising");
    setEditRound(managedStartup.raiseRound || "pre_seed");
    setEditInstrument(managedStartup.raiseInstrument || "safe");
    setEditTraction(managedStartup.tractionSummaryEn || "");
    setEditDeckUrl(managedStartup.deckUrl || "");
    setEditDocNote(managedStartup.verificationDocNote || "");
  }, [managedStartup?.id]);

  // Investor profile form state
  const [invName, setInvName] = useState(investorProfile.name);
  const [invOrg, setInvOrg] = useState(investorProfile.org);
  const [invEmail, setInvEmail] = useState(investorProfile.email);

  // Door QR Check-In state
  const [doorCode, setDoorCode] = useState("");
  const [doorResult, setDoorResult] = useState<"ok" | "duplicate" | "missing" | null>(null);

  // Inline destructive-action confirmation & feedback (avoids iframe-blocked window.confirm/alert)
  const [confirmErase, setConfirmErase] = useState(false);
  const [confirmClearSamples, setConfirmClearSamples] = useState(false);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);

  const handleStartupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !taglineEn.trim() || !founderName.trim()) return;
    const created = submitStartup({
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim() || nameEn.trim(),
      taglineEn: taglineEn.trim(),
      taglineAr: taglineEn.trim(),
      aboutEn: aboutEn.trim() || taglineEn.trim(),
      sector,
      city,
      stage,
      model,
      teamSize,
      website: website.trim(),
      founderName: founderName.trim(),
      fundraising: newRaising ? "raising" : null,
      raiseRound: newRaising ? newRaiseRound : null,
      raiseInstrument: newRaising ? newRaiseInstrument : null,
      verificationDocNote: newDocNote.trim() || undefined,
    });
    setManagedId(created.id);
    setStartupSaved(true);
    setNameEn("");
    setNameAr("");
    setTaglineEn("");
    setAboutEn("");
    setFounderName("");
    setWebsite("");
    setNewRaising(false);
    setNewDocNote("");
  };

  const handleSaveManagedStartup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedStartup) return;
    updateStartup(managedStartup.id, {
      taglineEn: editTagline.trim() || managedStartup.taglineEn,
      aboutEn: editAbout.trim() || managedStartup.aboutEn,
      stage: editStage,
      website: editWebsite.trim(),
      fundraising: editRaising ? "raising" : null,
      raiseRound: editRaising ? editRound : null,
      raiseInstrument: editRaising ? editInstrument : null,
      tractionSummaryEn: editTraction.trim(),
      deckUrl: editDeckUrl.trim(),
      verificationDocNote: editDocNote.trim(),
    });
    setEditNotice(t.workspace.editSaved);
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedStartup || !milestoneText.trim()) return;
    addStartupUpdate(managedStartup.id, milestoneText.trim());
    setMilestoneText("");
    setEditNotice(t.workspace.milestoneAdded);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedStartup || !memberName.trim() || !memberRole.trim()) return;
    addStartupMember(managedStartup.id, {
      name: memberName.trim(),
      roleEn: memberRole.trim(),
      roleAr: memberRole.trim(),
    });
    setMemberName("");
    setMemberRole("");
  };

  const handleDoorCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doorCode.trim()) return;
    const result = checkInByCode(doorCode);
    setDoorResult(result);
    if (result === "ok") setDoorCode("");
  };

  const handleExportAttendeesCsv = () => {
    const rows = [
      ["ticket_code", "event_id", "attendee_name", "attendee_email", "checked_in", "created_at"],
      ...tickets.map((tk) => [
        tk.code,
        tk.eventId,
        tk.attendeeName,
        tk.attendeeEmail,
        tk.checkedIn ? "yes" : "no",
        tk.createdAt,
      ]),
    ];
    // Prefix cells starting with = + - @ so spreadsheets don't run them as formulas.
    const cell = (v: unknown) => {
      let s = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csv = "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
    downloadTextFile("mixlat-attendees.csv", csv, "text/csv;charset=utf-8");
  };

  const handleExportMyDataJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        tickets,
        intros,
        mentorshipRequests,
        applications,
        partnerInquiries: inquiries,
        deckLinks,
        watchlistIds,
        investorProfile,
      },
      null,
      2
    );
    downloadTextFile("mixlat-my-data.json", payload, "application/json;charset=utf-8");
  };

  const tabs = [
    { key: "submit" as const, label: t.workspace.tabs.submitStartup },
    { key: "tickets" as const, label: `${t.workspace.tabs.tickets} (${tickets.length})` },
    {
      key: "intros" as const,
      label: `${t.workspace.tabs.intros} (${intros.length + mentorshipRequests.length})`,
    },
    {
      key: "investor" as const,
      label: `${t.workspace.tabs.investor} (${watchlistIds.length})`,
    },
    { key: "admin" as const, label: t.workspace.tabs.admin },
  ];

  const raisingStartups = startups.filter((s) => s.fundraising === "raising");
  const watchlistStartups = startups.filter((s) => watchlistIds.includes(s.id));
  const managedDeckLinks = managedStartup
    ? deckLinks.filter((dl) => dl.startupId === managedStartup.id)
    : [];

  const pendingStartups = startups.filter((s) => s.verification !== "verified");
  const pendingOpps = opportunities.filter((o) => o.status === "pending");

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-normal tracking-tight text-ink sm:text-5xl [text-wrap:balance]">
            {t.workspace.title}
          </h1>
          <p className="mt-3 text-base text-ink-muted">{t.workspace.intro}</p>
          <div role="note" className="mt-4 rounded-xl border border-warning/40 bg-warning-tint p-4 text-sm text-warning">
            <p className="font-semibold">{t.workspace.demoTitle}</p>
            <p className="mt-1">{t.workspace.demoBody}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportMyDataJson}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-outline-strong/60 bg-surface px-4 text-xs font-semibold text-ink hover:border-ink whitespace-nowrap"
          >
            <Download className="size-3.5" aria-hidden="true" />
            {t.workspace.exportJson}
          </button>
          {confirmErase ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-coral-border bg-surface px-3.5 py-2 text-xs">
              <span className="max-w-xs font-medium text-ink">{t.workspace.eraseConfirm}</span>
              <button
                type="button"
                onClick={() => {
                  eraseMyData();
                  setConfirmErase(false);
                  setWorkspaceNotice(t.workspace.erased);
                }}
                className="min-h-9 rounded-full bg-coral px-3.5 py-1.5 font-semibold text-cream"
              >
                {t.workspace.confirmAction}
              </button>
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="min-h-9 rounded-full border border-outline-strong px-3.5 py-1.5 font-semibold text-ink"
              >
                {t.workspace.cancelAction}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setWorkspaceNotice(null);
                setConfirmErase(true);
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-coral-border bg-surface px-4 text-xs font-semibold text-coral-text hover:border-coral-text whitespace-nowrap"
            >
              {t.workspace.eraseMyData}
            </button>
          )}
        </div>
      </div>

      {workspaceNotice && (
        <div role="status" className="mt-4 rounded-2xl bg-success-tint px-4 py-3 text-sm font-medium text-success">
          {workspaceNotice}
        </div>
      )}

      <div className="mt-8 flex max-w-full flex-nowrap gap-1 overflow-x-auto rounded-2xl border border-outline bg-surface p-1.5 sm:w-fit sm:flex-wrap">
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`relative min-h-9 shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? "text-cream" : "text-ink-muted hover:text-ink"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="workspace-tab-pill"
                  transition={{ duration: 0.2, ease: TOLAN_EASE }}
                  className="absolute inset-0 rounded-xl bg-ink"
                />
              )}
              <span className="relative z-10 tabular-nums">{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "submit" && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFounderSubTab("new")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                founderSubTab === "new"
                  ? "bg-ink text-cream"
                  : "border border-outline bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {t.workspace.subTabs.newStartup}
            </button>
            <button
              type="button"
              onClick={() => setFounderSubTab("manage")}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                founderSubTab === "manage"
                  ? "bg-ink text-cream"
                  : "border border-outline bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {t.workspace.subTabs.manageStartup}
            </button>
          </div>

          {founderSubTab === "new" && (
            <div className="rounded-3xl border border-outline bg-surface p-6 sm:p-8">
              {startupSaved && (
                <div className="mb-6 rounded-2xl bg-success-tint p-4 text-sm font-medium text-success">
                  {t.workspace.startupAdded}
                </div>
              )}
              <form onSubmit={handleStartupSubmit} className="grid gap-4 sm:grid-cols-2">
                <input
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder={t.ui.startupNameEnPh}
                  aria-label={t.ui.startupNameEnPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder={t.ui.startupNameArPh}
                  aria-label={t.ui.startupNameArPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  required
                  value={founderName}
                  onChange={(e) => setFounderName(e.target.value)}
                  placeholder={t.ui.founderNamePh}
                  aria-label={t.ui.founderNamePh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder={t.ui.websitePh}
                  aria-label={t.ui.websitePh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  required
                  value={taglineEn}
                  onChange={(e) => setTaglineEn(e.target.value)}
                  placeholder={t.ui.summaryPh}
                  aria-label={t.ui.summaryPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink sm:col-span-2"
                />
                <select
                  value={sector}
                  aria-label={t.ui.sel.sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                >
                  {Object.entries(SECTORS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v[lang]}
                    </option>
                  ))}
                </select>
                <select
                  value={city}
                  aria-label={t.ui.sel.city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                >
                  {Object.entries(CITIES)
                    .filter(([k]) => k !== "online")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v[lang]}
                      </option>
                    ))}
                </select>
                <select
                  value={stage}
                  aria-label={t.ui.sel.stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                >
                  {Object.entries(STAGES)
                    .filter(([k]) => k !== "any")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v[lang]}
                      </option>
                    ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={model}
                    aria-label={t.ui.sel.model}
                    onChange={(e) => setModel(e.target.value)}
                    className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                  >
                    {Object.entries(BUSINESS_MODELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v[lang]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={teamSize}
                    aria-label={t.ui.sel.teamSize}
                    onChange={(e) => setTeamSize(e.target.value)}
                    className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                  >
                    {Object.entries(TEAM_SIZES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v[lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={newDocNote}
                  onChange={(e) => setNewDocNote(e.target.value)}
                  placeholder={t.workspace.verificationDocPh}
                  aria-label={t.workspace.verificationDocPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink sm:col-span-2"
                />
                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={newRaising}
                      onChange={(e) => setNewRaising(e.target.checked)}
                      className="size-4 accent-coral"
                    />
                    {t.workspace.raisingToggle}
                  </label>
                  {newRaising && (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={newRaiseRound}
                        aria-label={t.directory.raiseRound}
                        onChange={(e) => setNewRaiseRound(e.target.value)}
                        className="h-9 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                      >
                        {Object.entries(RAISE_ROUNDS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[lang]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newRaiseInstrument}
                        aria-label={t.directory.raiseInstrument}
                        onChange={(e) => setNewRaiseInstrument(e.target.value)}
                        className="h-9 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                      >
                        {Object.entries(RAISE_INSTRUMENTS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={aboutEn}
                  onChange={(e) => setAboutEn(e.target.value)}
                  placeholder={t.ui.detailsPh}
                  aria-label={t.ui.detailsPh}
                  className="rounded-xl border border-outline-strong/60 bg-cream/40 p-4 text-sm text-ink sm:col-span-2"
                />
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-cream hover:bg-ink-muted"
                  >
                    {t.home.founderPanelCta}
                  </button>
                </div>
              </form>
            </div>
          )}

          {founderSubTab === "manage" && managedStartup && (
            <div className="space-y-6 rounded-3xl border border-outline bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-muted">
                  {t.workspace.selectStartup}
                  <select
                    value={managedStartup.id}
                    onChange={(e) => {
                      setEditNotice(null);
                      setManagedId(e.target.value);
                    }}
                    className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm font-semibold text-ink"
                  >
                    {startups.map((st) => (
                      <option key={st.id} value={st.id}>
                        {lang === "ar" ? st.nameAr : st.nameEn}
                      </option>
                    ))}
                  </select>
                </label>
                {onSelectStartup && (
                  <button
                    type="button"
                    onClick={() => onSelectStartup(managedStartup)}
                    className="rounded-full border border-outline-strong px-4 py-2 text-xs font-semibold text-ink hover:border-ink"
                  >
                    {t.workspace.openProfile}
                  </button>
                )}
              </div>

              {editNotice && (
                <div role="status" className="rounded-2xl bg-success-tint p-3.5 text-sm font-medium text-success">
                  {editNotice}
                </div>
              )}

              <form onSubmit={handleSaveManagedStartup} className="grid gap-4 sm:grid-cols-2">
                <input
                  value={editTagline}
                  onChange={(e) => setEditTagline(e.target.value)}
                  placeholder={t.ui.summaryPh}
                  aria-label={t.ui.summaryPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink sm:col-span-2"
                />
                <select
                  value={editStage}
                  aria-label={t.ui.sel.stage}
                  onChange={(e) => setEditStage(e.target.value)}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                >
                  {Object.entries(STAGES)
                    .filter(([k]) => k !== "any")
                    .map(([k, v]) => (
                      <option key={k} value={k}>
                        {v[lang]}
                      </option>
                    ))}
                </select>
                <input
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  placeholder={t.ui.websitePh}
                  aria-label={t.ui.websitePh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  value={editTraction}
                  onChange={(e) => setEditTraction(e.target.value)}
                  placeholder={t.workspace.tractionPh}
                  aria-label={t.workspace.tractionPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink sm:col-span-2"
                />
                <input
                  value={editDeckUrl}
                  onChange={(e) => setEditDeckUrl(e.target.value)}
                  placeholder={t.workspace.deckUrlPh}
                  aria-label={t.workspace.deckUrlPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <input
                  value={editDocNote}
                  onChange={(e) => setEditDocNote(e.target.value)}
                  placeholder={t.workspace.verificationDocPh}
                  aria-label={t.workspace.verificationDocPh}
                  className="h-11 rounded-xl border border-outline-strong/60 bg-cream/40 px-4 text-sm text-ink"
                />
                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={editRaising}
                      onChange={(e) => setEditRaising(e.target.checked)}
                      className="size-4 accent-coral"
                    />
                    {t.workspace.raisingToggle}
                  </label>
                  {editRaising && (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={editRound}
                        aria-label={t.directory.raiseRound}
                        onChange={(e) => setEditRound(e.target.value)}
                        className="h-9 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                      >
                        {Object.entries(RAISE_ROUNDS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[lang]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editInstrument}
                        aria-label={t.directory.raiseInstrument}
                        onChange={(e) => setEditInstrument(e.target.value)}
                        className="h-9 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                      >
                        {Object.entries(RAISE_INSTRUMENTS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v[lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={editAbout}
                  onChange={(e) => setEditAbout(e.target.value)}
                  placeholder={t.ui.detailsPh}
                  aria-label={t.ui.detailsPh}
                  className="rounded-xl border border-outline-strong/60 bg-cream/40 p-3.5 text-sm text-ink sm:col-span-2"
                />
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-ink px-6 text-xs font-semibold text-cream hover:bg-ink-muted"
                  >
                    {t.workspace.saveChanges}
                  </button>
                </div>
              </form>

              <div className="grid gap-6 border-t border-outline pt-6 md:grid-cols-2">
                {/* Post Milestone */}
                <div>
                  <h3 className="text-sm font-semibold text-ink">{t.directory.updatesTitle}</h3>
                  <form onSubmit={handleAddMilestone} className="mt-3 flex gap-2">
                    <input
                      value={milestoneText}
                      onChange={(e) => setMilestoneText(e.target.value)}
                      placeholder={t.workspace.milestonePh}
                      aria-label={t.workspace.milestonePh}
                      className="h-10 flex-1 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-ink px-4 text-xs font-semibold text-cream whitespace-nowrap"
                    >
                      {t.workspace.addMilestone}
                    </button>
                  </form>
                  <ul className="mt-3 divide-y divide-outline text-xs text-ink-muted">
                    {managedStartup.updates.map((u) => (
                      <li key={u.id} className="py-2.5 first:pt-1 last:pb-0">
                        <span className="font-mono text-ink-subtle tabular-nums">{u.date} — </span>
                        {lang === "ar" ? u.textAr : u.textEn}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Team Members */}
                <div>
                  <h3 className="text-sm font-semibold text-ink">{t.directory.teamTitle}</h3>
                  <form onSubmit={handleAddMember} className="mt-3 grid gap-2 sm:grid-cols-3">
                    <input
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder={t.workspace.memberNamePh}
                      aria-label={t.workspace.memberNamePh}
                      className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                    />
                    <input
                      value={memberRole}
                      onChange={(e) => setMemberRole(e.target.value)}
                      placeholder={t.workspace.memberRolePh}
                      aria-label={t.workspace.memberRolePh}
                      className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-xs text-ink"
                    />
                    <button
                      type="submit"
                      className="h-10 rounded-full border border-ink px-4 text-xs font-semibold text-ink hover:bg-ink hover:text-cream whitespace-nowrap"
                    >
                      {t.workspace.addMember}
                    </button>
                  </form>
                  <ul className="mt-3 divide-y divide-outline text-xs">
                    {managedStartup.members.map((m) => (
                      <li
                        key={m.name}
                        className="flex items-center justify-between gap-2 py-2 first:pt-1 last:pb-0"
                      >
                        <span>
                          <strong className="text-ink">{m.name}</strong> ·{" "}
                          <span className="text-ink-subtle">{lang === "ar" ? m.roleAr : m.roleEn}</span>
                        </span>
                        {managedStartup.members.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeStartupMember(managedStartup.id, m.name)}
                            className="inline-flex min-h-9 items-center font-semibold text-coral-text hover:underline whitespace-nowrap"
                          >
                            {t.workspace.removeMember}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {managedDeckLinks.length > 0 && (
                <div className="border-t border-outline pt-6">
                  <h3 className="text-sm font-semibold text-ink">{t.directory.deckTitle}</h3>
                  <div className="mt-3 divide-y divide-outline">
                    {managedDeckLinks.map((dl) => (
                      <div
                        key={dl.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs first:pt-1 last:pb-0"
                      >
                        <span className={`font-mono font-semibold ${dl.revoked ? "line-through text-ink-subtle" : "text-ink"}`}>
                          {dl.token} · {dl.recipientEmail}
                        </span>
                        {dl.revoked ? (
                          <span className="text-ink-subtle">{t.directory.revokedLabel}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => revokeWatermarkedDeckLink(dl.id)}
                            className="inline-flex min-h-9 items-center font-semibold text-coral-text hover:underline whitespace-nowrap"
                          >
                            {t.directory.revokeLink}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "tickets" && (
        <div className="mt-8 space-y-4">
          {tickets.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed border-outline-strong bg-surface p-10 text-center">
              <p className="text-sm text-ink-muted">{t.workspace.noTickets}</p>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                className="inline-flex min-h-10 items-center rounded-full bg-ink px-5 text-xs font-semibold text-cream hover:bg-ink-muted whitespace-nowrap"
              >
                {t.home.secondaryCta}
              </button>
            </div>
          ) : (
            tickets.map((tk) => {
              const ev = events.find((e) => e.id === tk.eventId);
              return (
                <div
                  key={tk.id}
                  className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-outline bg-surface p-6 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-coral-text">{tk.code}</p>
                    <h3 className="mt-1 text-lg font-semibold text-ink">
                      {ev ? (lang === "ar" ? ev.titleAr : ev.titleEn) : tk.eventId}
                    </h3>
                    <p className="mt-1 text-sm text-ink-muted">
                      {tk.attendeeName} · <span dir="ltr">{tk.attendeeEmail}</span>
                    </p>
                    <div className="mt-3">
                      {tk.checkedIn ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          {t.workspace.checkedIn}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => checkInTicket(tk.id)}
                          className="inline-flex min-h-9 items-center rounded-full border border-outline-strong px-4 text-xs font-semibold text-ink hover:bg-ink hover:text-cream whitespace-nowrap"
                        >
                          {t.workspace.checkIn}
                        </button>
                      )}
                    </div>
                  </div>
                  <QrMatrix code={tk.code} size={92} />
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "intros" && (
        <div className="mt-8 space-y-6">
          <div className="space-y-4">
            {intros.map((item) => {
              const st = startups.find((s) => s.id === item.startupId);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-outline bg-surface p-6 sm:flex-row sm:items-center"
                >
                  <div className="max-w-xl">
                    <p className="text-xs font-semibold text-coral-text tabular-nums">
                      {st ? (lang === "ar" ? st.nameAr : st.nameEn) : item.startupId} ·{" "}
                      {item.createdAt}
                    </p>
                    <p className="mt-1 text-base font-semibold text-ink">
                      {item.requesterName} — {item.requesterOrg}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">{item.note}</p>
                    {item.status === "accepted" && (
                      <p className="mt-2 text-xs font-semibold text-success">
                        {t.workspace.contactShared}: <span dir="ltr">{item.requesterEmail}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {item.status === "pending_founder" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => decideIntroRequest(item.id, "accepted")}
                          className="inline-flex min-h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-cream hover:bg-ink-muted whitespace-nowrap"
                        >
                          {t.workspace.accept}
                        </button>
                        <button
                          type="button"
                          onClick={() => decideIntroRequest(item.id, "declined")}
                          className="inline-flex min-h-9 items-center rounded-full border border-outline-strong px-4 text-xs font-semibold text-ink whitespace-nowrap"
                        >
                          {t.workspace.decline}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-ink-subtle">
                        {t.ui.status[item.status as keyof typeof t.ui.status] ?? item.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {mentorshipRequests.length > 0 && (
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="text-lg font-semibold text-ink tabular-nums">
                {t.workspace.mentorshipTitle} ({mentorshipRequests.length})
              </h2>
              <div className="mt-3 divide-y divide-outline">
                {mentorshipRequests.map((req) => {
                  const mentor = mentors.find((m) => m.id === req.mentorId);
                  return (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {mentor ? (lang === "ar" ? mentor.nameAr : mentor.nameEn) : req.mentorId}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {req.founderName} ({req.startupName}) · {req.topic}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {req.status === "active" ? (
                          <button
                            type="button"
                            onClick={() => updateMentorshipStatus(req.id, "completed")}
                            className="inline-flex min-h-9 items-center rounded-full border border-ink px-3.5 text-xs font-semibold text-ink hover:bg-ink hover:text-cream whitespace-nowrap"
                          >
                            {t.ui.markCompleted}
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-success">
                            {t.ui.status[req.status as keyof typeof t.ui.status] ?? req.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Outgoing / Sent Introductions Tracker */}
          <div className="rounded-2xl border border-outline bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink tabular-nums">
              {t.workspace.sentIntrosTitle} ({intros.length})
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{t.workspace.sentIntrosNote}</p>
            {intros.length === 0 ? (
              <p className="mt-4 text-sm text-ink-subtle">{t.workspace.sentIntrosEmpty}</p>
            ) : (
              <div className="mt-3 divide-y divide-outline">
                {intros.map((item) => {
                  const st = startups.find((s) => s.id === item.startupId);
                  return (
                    <div
                      key={`sent-${item.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {st ? (lang === "ar" ? st.nameAr : st.nameEn) : item.startupId}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {item.requesterOrg} · {item.createdAt}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          item.status === "accepted"
                            ? "text-success"
                            : item.status === "declined"
                            ? "text-coral-text"
                            : "text-ink-subtle"
                        }`}
                      >
                        {item.status === "pending_founder"
                          ? t.ui.status.pending
                          : t.ui.status[item.status as keyof typeof t.ui.status] ?? item.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {applications.length > 0 && (
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="text-lg font-semibold text-ink tabular-nums">
                {t.workspace.applicationsTitle} ({applications.length})
              </h2>
              <div className="mt-3 divide-y divide-outline">
                {applications.map((app) => {
                  const opp = opportunities.find((o) => o.id === app.opportunityId);
                  return (
                    <div
                      key={app.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {opp ? (lang === "ar" ? opp.titleAr : opp.titleEn) : app.opportunityId}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          {app.applicantName} · {app.createdAt}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-success">{t.ui.status.active}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "investor" && (
        <div className="mt-8 space-y-6">
          <div className="rounded-3xl border border-outline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-ink">{t.workspace.investorTitle}</h2>
                <p className="mt-1 text-sm text-ink-muted">{t.workspace.investorIntro}</p>
              </div>
              <button
                type="button"
                aria-pressed={investorProfile.vetted}
                onClick={() => setInvestorProfile({ vetted: !investorProfile.vetted })}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  investorProfile.vetted
                    ? "bg-success text-cream"
                    : "bg-ink text-cream hover:bg-ink-muted"
                }`}
              >
                {investorProfile.vetted
                  ? t.workspace.pauseInvestorCta
                  : t.workspace.unlockInvestorCta}
              </button>
            </div>

            {investorProfile.vetted && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                <ShieldCheck className="size-4" aria-hidden="true" />
                {t.workspace.vettedActiveBadge}
              </p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setInvestorProfile({
                  name: invName.trim(),
                  org: invOrg.trim(),
                  email: invEmail.trim(),
                  vetted: true,
                });
                setWorkspaceNotice(t.workspace.saveInvestorProfile);
              }}
              className="mt-5 grid gap-3 sm:grid-cols-4"
            >
              <input
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder={t.workspace.investorNamePh}
                aria-label={t.workspace.investorNamePh}
                className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              />
              <input
                value={invOrg}
                onChange={(e) => setInvOrg(e.target.value)}
                placeholder={t.workspace.investorOrgPh}
                aria-label={t.workspace.investorOrgPh}
                className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              />
              <input
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder={t.workspace.investorEmailPh}
                aria-label={t.workspace.investorEmailPh}
                className="h-10 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              />
              <button
                type="submit"
                className="h-10 rounded-full border border-ink px-4 text-xs font-semibold text-ink hover:bg-ink hover:text-cream whitespace-nowrap"
              >
                {t.workspace.saveInvestorProfile}
              </button>
            </form>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Raising Now Feed */}
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink tabular-nums">
                <TrendingUp className="size-4 text-coral-text" aria-hidden="true" />
                {t.workspace.raisingFeedTitle} ({raisingStartups.length})
              </h2>
              {raisingStartups.length === 0 ? (
                <p className="mt-4 text-sm text-ink-subtle">{t.workspace.raisingFeedEmpty}</p>
              ) : (
                <div className="mt-3 divide-y divide-outline">
                  {raisingStartups.map((st) => {
                    const saved = watchlistIds.includes(st.id);
                    return (
                      <div key={st.id} className="py-4 text-sm first:pt-1 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-ink">
                              {lang === "ar" ? st.nameAr : st.nameEn}
                            </p>
                            <p className="text-xs text-ink-subtle">
                              {txLabel(CITIES, st.city, lang)} · {txLabel(STAGES, st.stage, lang)}
                              {st.raiseRound ? ` · ${txLabel(RAISE_ROUNDS, st.raiseRound, lang)}` : ""}
                              {st.raiseInstrument ? ` · ${txLabel(RAISE_INSTRUMENTS, st.raiseInstrument, lang)}` : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(st.id)}
                            className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold whitespace-nowrap ${
                              saved
                                ? "border-coral bg-coral-tint text-coral-text"
                                : "border-outline-strong text-ink"
                            }`}
                          >
                            <Bookmark className="size-3" aria-hidden="true" />
                            {saved ? t.directory.watchlistSaved : t.directory.watchlistAdd}
                          </button>
                        </div>
                        {(st.tractionSummaryEn || st.tractionSummaryAr) && (
                          <p className="mt-2 text-xs text-ink-muted">
                            {lang === "ar"
                              ? st.tractionSummaryAr || st.tractionSummaryEn
                              : st.tractionSummaryEn || st.tractionSummaryAr}
                          </p>
                        )}
                        {onSelectStartup && (
                          <button
                            type="button"
                            onClick={() => onSelectStartup(st)}
                            className="mt-2 inline-flex min-h-9 items-center text-xs font-semibold text-coral-text hover:underline"
                          >
                            {t.workspace.openProfile}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Watchlist */}
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink tabular-nums">
                <Bookmark className="size-4 text-coral-text" aria-hidden="true" />
                {t.workspace.watchlistTitle} ({watchlistStartups.length})
              </h2>
              {watchlistStartups.length === 0 ? (
                <p className="mt-4 text-sm text-ink-subtle">{t.workspace.watchlistEmpty}</p>
              ) : (
                <div className="mt-3 divide-y divide-outline">
                  {watchlistStartups.map((st) => (
                    <div
                      key={`wl-${st.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {lang === "ar" ? st.nameAr : st.nameEn}
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {txLabel(SECTORS, st.sector, lang)} · {txLabel(CITIES, st.city, lang)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {onSelectStartup && (
                          <button
                            type="button"
                            onClick={() => onSelectStartup(st)}
                            className="inline-flex min-h-9 items-center rounded-full bg-ink px-3.5 text-xs font-semibold text-cream whitespace-nowrap"
                          >
                            {t.workspace.openProfile}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(st.id)}
                          className="inline-flex min-h-9 items-center rounded-full border border-outline-strong px-3 text-xs font-semibold text-ink whitespace-nowrap"
                        >
                          {t.workspace.removeMember}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "admin" && (
        <div className="mt-8 space-y-8">
          {/* Door QR Check-In Console */}
          <div className="rounded-3xl border border-outline bg-panel p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <QrCode className="size-5 text-coral-text" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-ink">{t.workspace.doorCheckTitle}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportAttendeesCsv}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-outline-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-ink whitespace-nowrap"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  {t.workspace.exportCsv}
                </button>
                {confirmClearSamples ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-coral-border bg-surface px-3 py-1.5 text-xs">
                    <span className="max-w-xs font-medium text-ink">{t.workspace.clearSamplesConfirm}</span>
                    <button
                      type="button"
                      onClick={() => {
                        deleteSampleData();
                        setConfirmClearSamples(false);
                        setWorkspaceNotice(t.workspace.samplesDeleted);
                      }}
                      className="min-h-9 rounded-full bg-coral px-3 py-1 font-semibold text-cream"
                    >
                      {t.workspace.confirmAction}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearSamples(false)}
                      className="min-h-9 rounded-full border border-outline-strong px-3 py-1 font-semibold text-ink"
                    >
                      {t.workspace.cancelAction}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceNotice(null);
                      setConfirmClearSamples(true);
                    }}
                    className="min-h-9 rounded-full border border-outline-strong bg-surface px-4 text-xs font-semibold text-ink hover:border-ink whitespace-nowrap"
                  >
                    {t.workspace.clearSamples}
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleDoorCheckIn} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                value={doorCode}
                onChange={(e) => setDoorCode(e.target.value)}
                placeholder={t.workspace.doorPlaceholder}
                aria-label={t.workspace.doorPlaceholder}
                className="h-11 flex-1 rounded-xl border border-outline-strong/60 bg-surface px-4 font-mono text-sm text-ink"
              />
              <button
                type="submit"
                className="h-11 rounded-full bg-ink px-6 text-sm font-semibold text-cream hover:bg-ink-muted"
              >
                {t.workspace.checkIn}
              </button>
            </form>

            {doorResult && (
              <div
                className={`mt-3 rounded-xl px-4 py-2.5 text-sm font-medium ${
                  doorResult === "ok"
                    ? "bg-success-tint text-success"
                    : "bg-warning-tint text-warning"
                }`}
              >
                {doorResult === "ok"
                  ? t.ui.doorOk
                  : doorResult === "duplicate"
                  ? t.ui.doorDup
                  : t.ui.doorMissing}
              </div>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="text-lg font-semibold text-ink tabular-nums">
                {t.workspace.verificationQueueTitle} ({pendingStartups.length})
              </h2>
              <div className="mt-3 divide-y divide-outline">
                {pendingStartups.length === 0 ? (
                  <p className="pt-1 text-sm text-ink-subtle">{t.ui.allVerified}</p>
                ) : (
                  pendingStartups.map((st) => (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {lang === "ar" ? st.nameAr : st.nameEn}
                        </p>
                        <p className="text-xs text-ink-subtle">
                          {txLabel(CITIES, st.city, lang)} · {t.status[st.verification]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => verifyStartup(st.id)}
                        className="inline-flex min-h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-cream hover:bg-ink-muted whitespace-nowrap"
                      >
                        {t.workspace.approveVerify}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="text-lg font-semibold text-ink tabular-nums">
                {t.workspace.moderationTitle} ({pendingOpps.length})
              </h2>
              <div className="mt-3 divide-y divide-outline">
                {pendingOpps.length === 0 ? (
                  <p className="pt-1 text-sm text-ink-subtle">{t.ui.noPendingOpps}</p>
                ) : (
                  pendingOpps.map((op) => (
                    <div
                      key={op.id}
                      className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {lang === "ar" ? op.titleAr : op.titleEn}
                        </p>
                        <p className="text-xs text-ink-subtle">{op.orgName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => publishOpportunity(op.id)}
                        className="inline-flex min-h-9 items-center rounded-full bg-ink px-4 text-xs font-semibold text-cream hover:bg-ink-muted whitespace-nowrap"
                      >
                        {t.workspace.publishOpp}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Email & WhatsApp Outbox */}
          <div className="rounded-2xl border border-outline bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink tabular-nums">
              {t.workspace.outboxTitle} ({outbox.length})
            </h2>
            <div className="mt-4 divide-y divide-outline">
              {outbox.slice(0, 6).map((msg) => (
                <div key={msg.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <div className="flex items-start gap-3">
                    {msg.channel === "whatsapp" ? (
                      <MessageSquare className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    ) : (
                      <Mail className="mt-0.5 size-4 shrink-0 text-coral-text" aria-hidden="true" />
                    )}
                    <div>
                      <p className="font-semibold text-ink">
                        {msg.subject}{" "}
                        <span className="font-normal text-ink-subtle"><span aria-hidden="true" className="rtl:inline-block rtl:-scale-x-100">→</span> <span dir="ltr">{msg.recipient}</span></span>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">{msg.preview}</p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-ink-subtle tabular-nums">
                    {msg.createdAt}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {inquiries.length > 0 && (
            <div className="rounded-2xl border border-outline bg-surface p-6">
              <h2 className="text-lg font-semibold text-ink tabular-nums">
                {t.workspace.partnerInquiriesTitle} ({inquiries.length})
              </h2>
              <div className="mt-3 divide-y divide-outline">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="py-3 text-sm">
                    <p className="font-semibold text-ink">
                      {inq.orgName} · {inq.contactName} (<span dir="ltr">{inq.email}</span>)
                    </p>
                    <p className="mt-1 text-ink-muted">{inq.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-outline bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink">{t.workspace.auditTitle}</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-outline text-xs text-ink-subtle">
                    <th className="pb-2 text-start font-medium">{t.ui.auditTime}</th>
                    <th className="pb-2 text-start font-medium">{t.ui.auditActor}</th>
                    <th className="pb-2 text-start font-medium">{t.ui.auditAction}</th>
                    <th className="pb-2 text-start font-medium">{t.ui.auditTarget}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {auditLog.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 pe-4 font-mono text-xs text-ink-subtle tabular-nums">
                        {entry.timestamp}
                      </td>
                      <td className="py-2.5 pe-4 font-medium text-ink">{entry.actor}</td>
                      <td className="py-2.5 pe-4 text-ink-muted">{entry.action}</td>
                      <td className="py-2.5 font-medium text-ink">{entry.target}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
