import React, { useEffect, useState, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Bookmark,
  CalendarPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  Link2,
  Lock,
  MapPin,
  ShieldCheck,
  ShieldQuestion,
  TrendingUp,
  X,
} from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import {
  BUSINESS_MODELS,
  CITIES,
  EVENT_FORMATS,
  EVENT_TYPES,
  OPPORTUNITY_CATEGORIES,
  RAISE_INSTRUMENTS,
  RAISE_ROUNDS,
  SECTORS,
  STAGES,
  TEAM_SIZES,
  txLabel,
} from "../data/taxonomy";
import type { EventItem, Opportunity, Startup, TicketRegistration } from "../types/mixlat";
import { buildIcsFile, downloadIcs, formatLocalizedDate, formatPluralCount, isOpenOpportunity, todayIso } from "../utils/format";
import { StartupMonogram, SampleBadge } from "./EcosystemCards";
import { QrMatrix } from "./QrPass";
import { TOLAN_EASE } from "./TolansMotion";

function ModalFrame({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const ui = getDict(useEcosystem().lang).ui;

  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Dialog keyboard behaviour (WAI-ARIA modal pattern): move focus in, keep Tab inside,
  // close on Escape, and return focus to whatever opened the dialog.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      );
    const id = window.setTimeout(() => panelRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === firstEl || active === panelRef.current)) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && active === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/45 backdrop-blur-xs"
          />
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.26, ease: TOLAN_EASE }}
            ref={panelRef}
            tabIndex={-1}
            className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-outline bg-surface p-6 shadow-2xl outline-none sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={ui.close}
              className="absolute end-5 top-5 inline-flex size-10 items-center justify-center rounded-full border border-outline bg-cream text-ink transition-colors hover:bg-ink hover:text-cream"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function CopyShareButton({ paramKey, paramVal }: { paramKey: string; paramVal: string }) {
  const { lang } = useEcosystem();
  const t = getDict(lang);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    // Build from scratch so links never carry other open dialogs' parameters.
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set(paramKey, paramVal);
    url.searchParams.set("lang", lang);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-full border border-outline-strong/50 bg-cream px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink whitespace-nowrap"
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-success" aria-hidden="true" />
          <span>{t.directory.linkCopied}</span>
        </>
      ) : (
        <>
          <Link2 className="size-3.5" aria-hidden="true" />
          <span>{t.directory.copyLink}</span>
        </>
      )}
    </button>
  );
}

export function StartupDetailModal({
  startup,
  onClose,
}: {
  startup: Startup | null;
  onClose: () => void;
}) {
  const {
    lang,
    opportunities,
    submitIntroRequest,
    deckLinks,
    createWatermarkedDeckLink,
    revokeWatermarkedDeckLink,
    watchlistIds,
    toggleWatchlist,
    investorProfile,
    setInvestorProfile,
    setActiveTab,
  } = useEcosystem();
  const t = getDict(lang);

  const [reqName, setReqName] = useState("");
  const [reqOrg, setReqOrg] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [sent, setSent] = useState(false);

  const [investorEmail, setInvestorEmail] = useState("");
  const introSectionRef = useRef<HTMLDivElement>(null);
  const introNameInputRef = useRef<HTMLInputElement>(null);

  const jumpToIntroForm = () => {
    introSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    window.setTimeout(() => introNameInputRef.current?.focus(), 200);
  };

  useEffect(() => {
    setSent(false);
    setReqName("");
    setReqOrg("");
    setReqEmail("");
    setReqNote("");
    setInvestorEmail(investorProfile.email || "");
  }, [startup?.id, investorProfile.email]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startup || !reqName.trim() || !reqEmail.includes("@")) return;
    submitIntroRequest({
      startupId: startup.id,
      requesterName: reqName.trim(),
      requesterOrg: reqOrg.trim() || "Independent",
      requesterEmail: reqEmail.trim(),
      note: reqNote.trim(),
    });
    setSent(true);
  };

  const handleGenerateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startup || !investorEmail.includes("@")) return;
    createWatermarkedDeckLink(startup.id, investorEmail.trim());
    setInvestorEmail("");
  };

  const startupDeckLinks = startup
    ? deckLinks.filter((l) => l.startupId === startup.id)
    : [];
  const startupOpenRoles = startup
    ? opportunities.filter((o) => o.startupSlug === startup.slug && isOpenOpportunity(o))
    : [];
  const isSaved = startup ? watchlistIds.includes(startup.id) : false;

  return (
    <ModalFrame
      open={Boolean(startup)}
      onClose={onClose}
      title={startup ? (lang === "ar" ? startup.nameAr : startup.nameEn) : ""}
    >
      {startup && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pe-10">
            <div className="flex items-start gap-4">
              <StartupMonogram s={startup} large />
              <div>
                <h2 className="text-2xl font-bold text-ink">
                  {lang === "ar" ? startup.nameAr : startup.nameEn}
                  <SampleBadge show={startup.isSample} />
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-subtle">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {txLabel(CITIES, startup.city, lang)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{txLabel(SECTORS, startup.sector, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{txLabel(STAGES, startup.stage, lang)}</span>
                </p>
                <div className="mt-2 text-xs font-semibold">
                  {startup.verification === "verified" ? (
                    <span className="inline-flex items-center gap-1.5 text-success">
                      <ShieldCheck className="size-4" aria-hidden="true" />
                      {t.status.verified}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-ink-subtle">
                      <ShieldQuestion className="size-4" aria-hidden="true" />
                      {t.status[startup.verification]}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <button
                type="button"
                onClick={jumpToIntroForm}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-cream transition-colors hover:bg-ink-muted whitespace-nowrap"
              >
                {t.directory.requestIntroCta}
              </button>
              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                {startup.website && /^https?:\/\//i.test(startup.website) && (
                  <a
                    href={startup.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-outline-strong/50 bg-cream px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink whitespace-nowrap"
                  >
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                    <span>{t.directory.visitWebsite}</span>
                  </a>
                )}
                <button
                  type="button"
                  aria-pressed={isSaved}
                  onClick={() => toggleWatchlist(startup.id)}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSaved
                      ? "border-coral bg-coral-tint text-coral-text"
                      : "border-outline-strong/50 bg-cream text-ink hover:border-ink"
                  }`}
                >
                  <Bookmark className="size-3.5" aria-hidden="true" />
                  {isSaved ? t.directory.watchlistSaved : t.directory.watchlistAdd}
                </button>
                <CopyShareButton paramKey="startup" paramVal={startup.slug} />
              </div>
            </div>
          </div>

          <p className="text-base leading-relaxed text-ink-muted">
            {lang === "ar" ? startup.aboutAr : startup.aboutEn}
          </p>

          {(startup.fundraising === "raising" || startup.tractionSummaryEn) && (
            <div className="rounded-2xl bg-coral-tint/45 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-coral-text">
                  <TrendingUp className="size-4" aria-hidden="true" />
                  {startup.fundraising === "raising" ? t.directory.raisingLabel : t.directory.tractionLabel}
                </span>
                {startup.fundraising === "raising" && (startup.raiseRound || startup.raiseInstrument) && (
                  <span className="text-xs font-semibold text-ink">
                    {[
                      startup.raiseRound ? `${t.directory.raiseRound}: ${txLabel(RAISE_ROUNDS, startup.raiseRound, lang)}` : "",
                      startup.raiseInstrument
                        ? `${t.directory.raiseInstrument}: ${txLabel(RAISE_INSTRUMENTS, startup.raiseInstrument, lang)}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </div>
              {(startup.tractionSummaryEn || startup.tractionSummaryAr) && (
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  <strong className="text-ink">{t.directory.tractionLabel}:</strong>{" "}
                  {lang === "ar"
                    ? startup.tractionSummaryAr || startup.tractionSummaryEn
                    : startup.tractionSummaryEn || startup.tractionSummaryAr}
                </p>
              )}
            </div>
          )}

          <dl className="grid grid-cols-3 gap-4 border-t border-outline pt-5 text-sm">
            <div>
              <dt className="text-xs text-ink-subtle">{t.ui.model}</dt>
              <dd className="mt-0.5 font-semibold text-ink">{txLabel(BUSINESS_MODELS, startup.model, lang)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">{t.ui.team}</dt>
              <dd className="mt-0.5 font-semibold text-ink">{txLabel(TEAM_SIZES, startup.teamSize, lang)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">{t.ui.founded}</dt>
              <dd className="mt-0.5 font-semibold text-ink tabular-nums">{startup.foundedYear}</dd>
            </div>
          </dl>

          {/* Verification criteria (§4.3) */}
          <div className="border-t border-outline pt-5">
            <h3 className="text-sm font-semibold text-ink">{t.directory.verificationTitle}</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className={`size-4 shrink-0 ${
                    startup.verificationNotes.registrationChecked ? "text-success" : "text-outline-strong"
                  }`}
                  aria-hidden="true"
                />
                <span>{t.directory.existenceCheck}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className={`size-4 shrink-0 ${
                    startup.verificationNotes.activePresence ? "text-success" : "text-outline-strong"
                  }`}
                  aria-hidden="true"
                />
                <span>{t.directory.activePresence}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2
                  className={`size-4 shrink-0 ${
                    startup.verificationNotes.coreFieldsComplete ? "text-success" : "text-outline-strong"
                  }`}
                  aria-hidden="true"
                />
                <span>{t.directory.coreComplete}</span>
              </li>
            </ul>
            {startup.verificationDocNote && (
              <p className="mt-3 text-xs text-ink-muted">
                <strong className="text-ink">{t.directory.verificationDocLabel}:</strong>{" "}
                {startup.verificationDocNote}
              </p>
            )}
          </div>

          <div className="grid gap-6 border-t border-outline pt-5 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">{t.directory.teamTitle}</h3>
              <ul className="mt-2.5 space-y-2">
                {startup.members.map((m) => (
                  <li key={m.name} className="text-sm">
                    <p className="font-medium text-ink">{m.name}</p>
                    <p className="text-xs text-ink-subtle">
                      {lang === "ar" ? m.roleAr : m.roleEn}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink">{t.directory.updatesTitle}</h3>
              {startup.updates.length > 0 ? (
                <ul className="mt-2.5 space-y-2">
                  {startup.updates.map((u) => (
                    <li key={u.id} className="text-xs leading-relaxed text-ink-muted">
                      <span className="font-mono text-ink-subtle tabular-nums">{u.date} — </span>
                      {lang === "ar" ? u.textAr : u.textEn}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2.5 text-xs text-ink-subtle">{t.directory.noUpdates}</p>
              )}
            </div>
          </div>

          {startupOpenRoles.length > 0 && (
            <div className="border-t border-outline pt-5">
              <h3 className="text-sm font-semibold text-ink">{t.directory.openRolesTitle}</h3>
              <div className="mt-2.5 divide-y divide-outline">
                {startupOpenRoles.map((op) => (
                  <div
                    key={op.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-ink">
                      {lang === "ar" ? op.titleAr : op.titleEn}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setActiveTab("opportunities");
                      }}
                      className="font-semibold text-coral-text underline-offset-4 hover:underline"
                    >
                      {t.opportunities.applyNative}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Watermarked Expiring Deck Access (§4.9) — gated to Vetted Investors / Founders */}
          <div className="border-t border-outline pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Lock className="size-4 text-coral-text" aria-hidden="true" />
                <h3>{t.directory.deckTitle}</h3>
              </div>
              {startup.deckUrl && investorProfile.vetted && (
                <span className="text-xs font-semibold text-success">
                  {t.directory.openDeckPreview}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-ink-muted">{t.directory.deckHint}</p>

            {!investorProfile.vetted ? (
              <div className="mt-3 rounded-2xl bg-panel/70 p-4 text-xs">
                <p className="font-semibold text-ink">{t.directory.deckGatedTitle}</p>
                <p className="mt-1 text-ink-muted">{t.directory.deckGatedBody}</p>
                <button
                  type="button"
                  onClick={() => setInvestorProfile({ vetted: true })}
                  className="mt-3 inline-flex min-h-9 items-center rounded-full border border-ink px-4 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-cream"
                >
                  {t.directory.unlockInvestorPreview}
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={handleGenerateDeck} className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    required
                    type="email"
                    value={investorEmail}
                    onChange={(e) => setInvestorEmail(e.target.value)}
                    placeholder={t.directory.deckEmailPlaceholder}
                    aria-label={t.directory.deckEmailPlaceholder}
                    className="h-10 flex-1 rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
                  />
                  <button
                    type="submit"
                    className="h-10 shrink-0 rounded-full border border-ink px-4 text-xs font-semibold text-ink transition-colors hover:bg-ink hover:text-cream whitespace-nowrap"
                  >
                    {t.directory.deckGenerate}
                  </button>
                </form>
                {startupDeckLinks.length > 0 && (
                  <div className="mt-3 divide-y divide-outline">
                    {startupDeckLinks.map((dl) => (
                      <div
                        key={dl.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <span className={`font-mono font-semibold ${dl.revoked ? "line-through text-ink-subtle" : "text-ink"}`}>
                          {dl.token}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-ink-muted">
                            {t.ui.watermark}: <span dir="ltr">{dl.recipientEmail}</span> ·{" "}
                            {dl.revoked
                              ? t.directory.revokedLabel
                              : `${t.ui.expires}: ${formatLocalizedDate(dl.expiresAt, lang)}`}
                          </span>
                          {!dl.revoked && (
                            <button
                              type="button"
                              onClick={() => revokeWatermarkedDeckLink(dl.id)}
                              className="font-semibold text-coral-text underline-offset-2 hover:underline"
                            >
                              {t.directory.revokeLink}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Double-Opt-In Warm Introduction Request */}
          <div ref={introSectionRef} className="rounded-2xl bg-panel p-5">
            <h3 className="text-base font-semibold text-ink">{t.directory.requestIntroCta}</h3>
            {sent ? (
              <div className="mt-3 rounded-xl bg-success-tint p-4 text-sm text-success">
                <p className="font-semibold">{t.directory.introSentTitle}</p>
                <p className="mt-1">{t.directory.introSentBody}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    ref={introNameInputRef}
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder={t.directory.introFormName}
                    aria-label={t.directory.introFormName}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                  <input
                    required
                    value={reqOrg}
                    onChange={(e) => setReqOrg(e.target.value)}
                    placeholder={t.directory.introFormOrg}
                    aria-label={t.directory.introFormOrg}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                </div>
                <input
                  required
                  type="email"
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder={t.directory.introFormEmail}
                  aria-label={t.directory.introFormEmail}
                  className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                />
                <textarea
                  required
                  rows={2}
                  value={reqNote}
                  onChange={(e) => setReqNote(e.target.value)}
                  placeholder={t.directory.introFormNote}
                  aria-label={t.directory.introFormNote}
                  className="w-full rounded-xl border border-outline-strong/60 bg-surface p-3.5 text-sm text-ink"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-cream transition-colors hover:bg-ink-muted"
                >
                  {t.directory.sendIntro}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

export function EventDetailModal({
  event,
  onClose,
}: {
  event: EventItem | null;
  onClose: () => void;
}) {
  const { lang, registerForEvent } = useEcosystem();
  const t = getDict(lang);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [ticket, setTicket] = useState<TicketRegistration | null>(null);

  useEffect(() => {
    setTicket(null);
    setName("");
    setEmail("");
    setPhone("");
  }, [event?.id]);

  const handleRsvp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !name.trim() || !email.includes("@")) return;
    const issued = registerForEvent(event.id, name.trim(), email.trim(), phone.trim() || undefined);
    setTicket(issued);
  };

  const handleDownloadIcs = () => {
    if (!event) return;
    const ics = buildIcsFile({
      title: lang === "ar" ? event.titleAr : event.titleEn,
      description: lang === "ar" ? event.summaryAr : event.summaryEn,
      location: lang === "ar" ? event.venueAr : event.venueEn,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
    });
    downloadIcs(`${event.slug}.ics`, ics);
  };

  return (
    <ModalFrame
      open={Boolean(event)}
      onClose={onClose}
      title={event ? (lang === "ar" ? event.titleAr : event.titleEn) : ""}
    >
      {event && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 pe-10">
            <div>
              <p className="text-xs font-semibold text-coral-text">
                {[
                  txLabel(EVENT_TYPES, event.type, lang),
                  txLabel(CITIES, event.city, lang),
                  event.city === "online" && event.format === "online"
                    ? null
                    : txLabel(EVENT_FORMATS, event.format, lang),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-ink">
                {lang === "ar" ? event.titleAr : event.titleEn}
                <SampleBadge show={event.isSample} />
              </h2>
              <p className="mt-2 text-sm text-ink-muted">
                {lang === "ar" ? event.venueAr : event.venueEn} ·{" "}
                <span className="tabular-nums">
                  {formatLocalizedDate(event.startsAt, lang, {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </p>
            </div>
            <CopyShareButton paramKey="event" paramVal={event.slug} />
          </div>

          <p className="text-base leading-relaxed text-ink-muted">
            {lang === "ar" ? event.summaryAr : event.summaryEn}
          </p>

          <div className="grid gap-6 border-t border-outline pt-5 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">{t.events.agendaTitle}</h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                {event.agenda.map((item) => (
                  <li key={item.time} className="flex gap-3">
                    <span className="font-mono text-xs font-medium text-coral-text tabular-nums">
                      {item.time}
                    </span>
                    <span className="text-ink-muted">{lang === "ar" ? item.ar : item.en}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-ink">{t.events.speakersTitle}</h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                {event.speakers.map((sp) => (
                  <li key={sp.name}>
                    <p className="font-medium text-ink">{sp.name}</p>
                    <p className="text-xs text-ink-subtle">{sp.role}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl bg-panel p-5">
            {ticket ? (
              <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-success">{t.events.ticketIssued}</p>
                  <p className="mt-1 font-mono text-xl font-bold text-ink">{ticket.code}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {ticket.attendeeName} · {ticket.attendeeEmail}
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="mt-3 inline-flex items-center gap-2 rounded-full border border-outline-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-ink hover:text-cream"
                  >
                    <CalendarPlus className="size-4" aria-hidden="true" />
                    {t.events.downloadIcs}
                  </button>
                </div>
                <QrMatrix code={ticket.code} size={108} />
              </div>
            ) : (
              <form onSubmit={handleRsvp} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-ink">{t.events.rsvpTitle}</h3>
                  <span className="text-xs font-medium text-ink-subtle tabular-nums">
                    {(() => {
                      const left = Math.max(0, event.capacity - event.registered);
                      return left > 0
                        ? formatPluralCount(left, lang, t.events.seatsLeftPlural)
                        : t.events.full;
                    })()}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.events.rsvpName}
                    aria-label={t.events.rsvpName}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.events.rsvpEmail}
                    aria-label={t.events.rsvpEmail}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                  <input
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.events.rsvpPhone}
                    aria-label={t.events.rsvpPhone}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink sm:col-span-2"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={event.registered >= event.capacity}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-cream transition-colors hover:bg-ink-muted disabled:opacity-50"
                  >
                    {t.events.rsvpCta}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-outline-strong/50 bg-surface px-4 text-xs font-semibold text-ink hover:border-ink"
                  >
                    <CalendarPlus className="size-4" aria-hidden="true" />
                    {t.events.downloadIcs}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

export function OpportunityDetailModal({
  opportunity,
  onClose,
}: {
  opportunity: Opportunity | null;
  onClose: () => void;
}) {
  const { lang, applyToOpportunity } = useEcosystem();
  const t = getDict(lang);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [portfolio, setPortfolio] = useState("");
  const [pitch, setPitch] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setSubmitted(false);
    setName("");
    setEmail("");
    setPortfolio("");
    setPitch("");
  }, [opportunity?.id]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunity || !name.trim() || !email.includes("@")) return;
    applyToOpportunity({
      opportunityId: opportunity.id,
      applicantName: name.trim(),
      applicantEmail: email.trim(),
      portfolioUrl: portfolio.trim(),
      pitch: pitch.trim(),
    });
    setSubmitted(true);
  };

  return (
    <ModalFrame
      open={Boolean(opportunity)}
      onClose={onClose}
      title={opportunity ? (lang === "ar" ? opportunity.titleAr : opportunity.titleEn) : ""}
    >
      {opportunity && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pe-10">
            <div>
              <p className="text-xs font-semibold text-coral-text">
                {txLabel(OPPORTUNITY_CATEGORIES, opportunity.category, lang)} ·{" "}
                {txLabel(CITIES, opportunity.city, lang)} · {txLabel(STAGES, opportunity.stage, lang)}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-ink">
                {lang === "ar" ? opportunity.titleAr : opportunity.titleEn}
              </h2>
              <p className="mt-1 text-sm font-medium text-ink-muted">
                {opportunity.orgName} · {t.opportunities.deadlineLabel}:{" "}
                {formatLocalizedDate(opportunity.deadline, lang)}
              </p>
            </div>
            <CopyShareButton paramKey="opp" paramVal={opportunity.id} />
          </div>

          <p className="text-base leading-relaxed text-ink-muted">
            {lang === "ar" ? opportunity.descriptionAr : opportunity.descriptionEn}
          </p>

          <div className="rounded-2xl bg-panel p-5">
            {opportunity.applyMode === "external" && opportunity.applyUrl ? (
              <a
                href={opportunity.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-cream"
              >
                {t.opportunities.applyExternal}
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            ) : submitted ? (
              <div className="rounded-xl bg-success-tint p-4 text-sm font-medium text-success">
                {t.opportunities.applySuccess}
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-3">
                <h3 className="text-base font-semibold text-ink">{t.opportunities.applyTitle}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.directory.introFormName}
                    aria-label={t.directory.introFormName}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.directory.introFormEmail}
                    aria-label={t.directory.introFormEmail}
                    className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                  />
                </div>
                <input
                  value={portfolio}
                  onChange={(e) => setPortfolio(e.target.value)}
                  placeholder={t.opportunities.applyPortfolio}
                  aria-label={t.opportunities.applyPortfolio}
                  className="h-11 w-full rounded-xl border border-outline-strong/60 bg-surface px-3.5 text-sm text-ink"
                />
                <textarea
                  required
                  rows={3}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  placeholder={t.opportunities.applyPitch}
                  aria-label={t.opportunities.applyPitch}
                  className="w-full rounded-xl border border-outline-strong/60 bg-surface p-3.5 text-sm text-ink"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-cream hover:bg-ink-muted"
                >
                  {t.opportunities.applyNative}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </ModalFrame>
  );
}

export function SubmitOpportunityModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { lang, submitOpportunity } = useEcosystem();
  const t = getDict(lang);

  const [titleEn, setTitleEn] = useState("");
  const [orgName, setOrgName] = useState("");
  const [category, setCategory] = useState<Opportunity["category"]>("grant");
  const [city, setCity] = useState("baghdad");
  const [stage, setStage] = useState("any");
  const [deadline, setDeadline] = useState(() => todayIso(new Date(Date.now() + 30 * 86_400_000)));
  const [descriptionEn, setDescriptionEn] = useState("");
  const [done, setDone] = useState(false);

  // Each time the dialog opens, show the empty form (not the last success message).
  useEffect(() => {
    if (!open) return;
    setDone(false);
    setTitleEn("");
    setOrgName("");
    setDescriptionEn("");
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !orgName.trim()) return;
    submitOpportunity({
      titleEn: titleEn.trim(),
      titleAr: titleEn.trim(),
      orgName: orgName.trim(),
      category,
      city,
      stage,
      deadline,
      descriptionEn: descriptionEn.trim(),
    });
    setDone(true);
  };

  return (
    <ModalFrame open={open} onClose={onClose} title={t.opportunities.submitOppTitle}>
      <div className="space-y-4 pe-4">
        <h2 className="text-2xl font-bold text-ink">{t.opportunities.submitOppTitle}</h2>
        <p className="text-sm text-ink-muted">{t.opportunities.submitOppNote}</p>

        {done ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-success-tint p-4 text-sm font-medium text-success">
              {t.opportunities.submitOppDone}
            </div>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setTitleEn("");
                setOrgName("");
                setDescriptionEn("");
                onClose();
              }}
              className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-cream"
            >
              {t.ui.ok}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder={t.ui.oppTitlePh}
              aria-label={t.ui.oppTitlePh}
              className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3.5 text-sm text-ink"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder={t.ui.orgPh}
                aria-label={t.ui.orgPh}
                className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3.5 text-sm text-ink"
              />
              <select
                value={category}
                aria-label={t.ui.sel.category}
                onChange={(e) => setCategory(e.target.value as Opportunity["category"])}
                className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              >
                {Object.entries(OPPORTUNITY_CATEGORIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[lang]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={city}
                aria-label={t.ui.sel.city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              >
                {Object.entries(CITIES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[lang]}
                  </option>
                ))}
              </select>
              <select
                value={stage}
                aria-label={t.ui.sel.stage}
                onChange={(e) => setStage(e.target.value)}
                className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              >
                {Object.entries(STAGES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v[lang]}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="h-11 w-full rounded-xl border border-outline-strong/60 bg-cream/40 px-3 text-sm text-ink"
              />
            </div>
            <textarea
              required
              rows={3}
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder={t.ui.oppDetailsPh}
              aria-label={t.ui.oppDetailsPh}
              className="w-full rounded-xl border border-outline-strong/60 bg-cream/40 p-3.5 text-sm text-ink"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-cream hover:bg-ink-muted"
            >
              {t.opportunities.submitCta}
            </button>
          </form>
        )}
      </div>
    </ModalFrame>
  );
}
