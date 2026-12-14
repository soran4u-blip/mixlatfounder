import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Clock, MapPin, ShieldCheck, ShieldQuestion } from "lucide-react";
import { useEcosystem } from "../context/EcosystemContext";
import { getDict } from "../data/i18n";
import {
  BUSINESS_MODELS,
  CITIES,
  EVENT_FORMATS,
  EVENT_TYPES,
  OPPORTUNITY_CATEGORIES,
  RAISE_ROUNDS,
  SECTORS,
  STAGES,
  txLabel,
} from "../data/taxonomy";
import type { EventItem, Opportunity, Startup } from "../types/mixlat";
import { daysUntilDeadline, formatLocalizedDate, formatPluralCount } from "../utils/format";
import { MagneticSurface } from "./TolansMotion";

/** Marks made-up records so nobody mistakes them for real companies or events (plan §19: no dummy listings). */
export function SampleBadge({ show }: { show?: boolean }) {
  const { lang } = useEcosystem();
  if (!show) return null;
  return (
    <span className="ms-2 inline-flex shrink-0 whitespace-nowrap rounded-full bg-warning-tint px-2 py-0.5 align-middle text-[11px] font-medium leading-none text-warning">
      {getDict(lang).directory.sampleBadge}
    </span>
  );
}

export function StartupMonogram({ s, large = false }: { s: Startup; large?: boolean }) {
  const initials = s.nameEn
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  return (
    <span
      className={`flex shrink-0 items-center justify-center font-bold text-cream ${
        large ? "size-16 rounded-2xl text-xl" : "size-12 rounded-xl text-base"
      }`}
      style={{ backgroundColor: s.brandColor }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function StartupCard({
  startup,
  onSelect,
}: {
  startup: Startup;
  onSelect: (s: Startup) => void;
}) {
  const { lang } = useEcosystem();
  const t = getDict(lang);
  const Arrow = lang === "ar" ? ArrowLeft : ArrowRight;
  const isVerified = startup.verification === "verified";

  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <button
        type="button"
        onClick={() => onSelect(startup)}
        className="group flex h-full w-full flex-col p-6 text-start"
      >
        <div className="flex w-full items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <StartupMonogram s={startup} />
            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold text-ink">
                {lang === "ar" ? startup.nameAr : startup.nameEn}
                <SampleBadge show={startup.isSample} />
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-subtle">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{txLabel(CITIES, startup.city, lang)}</span>
              </p>
            </div>
          </div>
          <Arrow
            className="mt-1 size-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 group-hover:text-ink"
            aria-hidden="true"
          />
        </div>

        {/* Clean unboxed verification & fundraising line — zero pill clutter */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
          {isVerified ? (
            <span className="inline-flex items-center gap-1.5 text-success">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              {t.status.verified}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-ink-subtle">
              <ShieldQuestion className="size-4 shrink-0" aria-hidden="true" />
              {t.status[startup.verification]}
            </span>
          )}
          {startup.fundraising === "raising" && (
            <span className="text-coral-text font-semibold">
              · {t.directory.raisingLabel}
              {startup.raiseRound ? ` (${txLabel(RAISE_ROUNDS, startup.raiseRound, lang)})` : ""}
            </span>
          )}
        </div>

        <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-muted">
          {lang === "ar" ? startup.taglineAr : startup.taglineEn}
        </p>

        {/* Clean typographic separator metadata */}
        <div className="mt-5 flex w-full flex-wrap items-center gap-2 border-t border-outline pt-4 text-xs font-medium text-ink-subtle">
          <span>{txLabel(SECTORS, startup.sector, lang)}</span>
          <span aria-hidden="true">·</span>
          <span>{txLabel(STAGES, startup.stage, lang)}</span>
          <span aria-hidden="true">·</span>
          <span>{txLabel(BUSINESS_MODELS, startup.model, lang)}</span>
        </div>
      </button>
    </MagneticSurface>
  );
}

export function EventCard({
  event,
  onSelect,
  showImage = false,
}: {
  event: EventItem;
  onSelect: (e: EventItem) => void;
  showImage?: boolean;
}) {
  const { lang } = useEcosystem();
  const t = getDict(lang);
  const [imgErr, setImgErr] = useState(false);

  const d = new Date(event.startsAt);
  const loc = lang === "ar" ? "ar-IQ" : "en-GB";
  const month = new Intl.DateTimeFormat(loc, { month: "short" }).format(d);
  const day = new Intl.DateTimeFormat(loc, { day: "numeric" }).format(d);
  const seatsLeft = Math.max(0, event.capacity - event.registered);

  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <button
        type="button"
        onClick={() => onSelect(event)}
        className="group flex h-full w-full flex-col text-start"
      >
        {showImage && event.coverImage && (
          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-outline bg-panel">
            {!imgErr ? (
              <img
                loading="lazy"
                decoding="async"
                src={event.coverImage}
                alt={lang === "ar" ? event.titleAr : event.titleEn}
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-panel text-sm font-medium text-ink-muted">
                {lang === "ar" ? event.titleAr : event.titleEn}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-1 items-start gap-4 p-6">
          <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-panel text-ink tabular-nums">
            <span className="text-xs font-semibold text-coral-text">{month}</span>
            <span className="text-2xl font-bold leading-none">{day}</span>
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-ink-subtle">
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
            <h3 className="mt-1 text-lg font-semibold leading-snug text-ink group-hover:underline group-hover:underline-offset-4">
              {lang === "ar" ? event.titleAr : event.titleEn}
              <SampleBadge show={event.isSample} />
            </h3>
            <p className="mt-2 line-clamp-2 text-sm text-ink-muted">
              {lang === "ar" ? event.summaryAr : event.summaryEn}
            </p>
            <p className="mt-3 text-xs font-medium text-ink-subtle tabular-nums">
              {formatLocalizedDate(event.startsAt, lang, {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              · {seatsLeft > 0 ? formatPluralCount(seatsLeft, lang, t.events.seatsLeftPlural) : t.events.full}
            </p>
          </div>
        </div>
      </button>
    </MagneticSurface>
  );
}

export function OpportunityCard({
  opp,
  onSelect,
}: {
  opp: Opportunity;
  onSelect: (o: Opportunity) => void;
}) {
  const { lang } = useEcosystem();
  const t = getDict(lang);
  const days = daysUntilDeadline(opp.deadline);
  const deadlineTone =
    days < 0
      ? "text-ink-subtle"
      : days <= 7
      ? "text-coral-text"
      : days <= 21
      ? "text-warning"
      : "text-success";

  const deadlineText =
    days < 0
      ? t.opportunities.closed
      : days === 0
      ? t.opportunities.closesToday
      : formatPluralCount(days, lang, t.opportunities.daysLeftPlural);

  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <article className="flex h-full flex-col justify-between p-6">
        <div>
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-coral-text">
              {txLabel(OPPORTUNITY_CATEGORIES, opp.category, lang)}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${deadlineTone}`}
            >
              <Clock className="size-3.5" aria-hidden="true" />
              {deadlineText}
            </span>
          </div>

          <h3 className="mt-2.5 text-lg font-semibold leading-snug text-ink">
            {lang === "ar" ? opp.titleAr : opp.titleEn}
            <SampleBadge show={opp.isSample} />
          </h3>
          <p className="mt-1 text-xs font-medium text-ink-subtle">
            {opp.orgName} · {txLabel(CITIES, opp.city, lang)}
            {opp.stage !== "any" && opp.stage in STAGES ? ` · ${txLabel(STAGES, opp.stage, lang)}` : ""}
          </p>

          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-muted">
            {lang === "ar" ? opp.descriptionAr : opp.descriptionEn}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-outline pt-4">
          <span className="text-xs text-ink-subtle tabular-nums">
            {t.opportunities.deadlineLabel}: {formatLocalizedDate(opp.deadline, lang)}
          </span>
          <button
            type="button"
            onClick={() => onSelect(opp)}
            className="inline-flex min-h-9 items-center justify-center rounded-full border border-outline-strong/50 px-4 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream whitespace-nowrap"
          >
            {opp.applyMode === "native"
              ? t.opportunities.applyNative
              : t.opportunities.applyExternal}
          </button>
        </div>
      </article>
    </MagneticSurface>
  );
}
