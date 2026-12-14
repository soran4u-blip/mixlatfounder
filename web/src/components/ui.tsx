import Link from "next/link";
import Image from "next/image";
import { imageUrl } from "@/lib/image-url";
import { BadgeCheck, Clock, MapPin, ShieldQuestion } from "lucide-react";
import { COUNTS, getDictionary, plural, type Locale, pick, formatDate } from "@/lib/i18n";
import { BUSINESS_MODELS, CITIES, EVENT_FORMATS, EVENT_TYPES, OPPORTUNITY_CATEGORIES, SECTORS, STAGES, label } from "@/lib/taxonomy";
import { daysUntil, type EventRow, type Opportunity, type Startup } from "@/lib/data";
import { MagneticSurface } from "@/components/motion";

export function VerificationBadge({ status, lang }: { status: string; lang: Locale }) {
  const t = getDictionary(lang).common;
  if (status === "verified") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 font-headline text-label-md font-medium text-success">
        <BadgeCheck className="size-4 shrink-0" aria-hidden /> {t.verified}
      </span>
    );
  }
  const text = status === "pending" ? t.pending : status === "rejected" ? t.rejected : t.selfReported;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 font-headline text-label-md text-on-surface-subtle">
      <ShieldQuestion className="size-4 shrink-0" aria-hidden /> {text}
    </span>
  );
}

export function SampleTag({ show, lang }: { show: number | boolean; lang: Locale }) {
  if (!show) return null;
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-warning-tint px-2 py-0.5 align-middle font-headline text-[11px] font-medium leading-none text-warning">
      {getDictionary(lang).common.sample}
    </span>
  );
}

export function StartupLogo({ s, size = "md" }: { s: Pick<Startup, "name_en" | "brand_color"> & { logo?: string | null }; size?: "md" | "lg" }) {
  const initials = s.name_en.split(" ").map((w) => w[0]).slice(0, 2).join("");
  const cls = size === "lg" ? "size-16 text-headline-md rounded-xl" : "size-12 text-title-md rounded-xl";
  const src = imageUrl(s.logo);
  if (src) {
    return <Image src={src} alt="" width={size === "lg" ? 64 : 48} height={size === "lg" ? 64 : 48} unoptimized className={`${cls} shrink-0 border border-outline bg-white object-contain`} />;
  }
  return (
    <span
      className={`${cls} flex shrink-0 items-center justify-center font-headline font-bold text-white`}
      style={{ backgroundColor: s.brand_color }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function StartupCard({ s, lang }: { s: Startup; lang: Locale }) {
  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <Link href={`/${lang}/startups/${s.slug}`} className="flex h-full flex-col gap-base p-lg">
        <div className="flex min-w-0 items-center gap-md">
          <StartupLogo s={s} />
          <div className="min-w-0">
            <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
            <p className="flex items-center gap-xs text-label-md text-on-surface-subtle">
              <MapPin className="size-3.5 shrink-0" aria-hidden /> {label(CITIES, s.city, lang)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <VerificationBadge status={s.verification} lang={lang} />
          <SampleTag show={s.is_sample} lang={lang} />
        </div>
        <p className="line-clamp-2 flex-1 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
        <ul className="flex flex-wrap items-center gap-x-base gap-y-1 border-t border-outline pt-md font-headline text-label-md text-on-surface-subtle">
          <li>{label(SECTORS, s.sector, lang)}</li>
          <li>{label(STAGES, s.stage, lang)}</li>
          <li>{label(BUSINESS_MODELS, s.business_model, lang)}</li>
        </ul>
      </Link>
    </MagneticSurface>
  );
}

export function DateBlock({ iso, lang }: { iso: string; lang: Locale }) {
  const d = new Date(iso);
  const loc = lang === "ar" ? "ar-IQ" : "en-GB";
  return (
    <span className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-panel text-on-surface tabular-nums">
      <span className="font-headline text-label-md font-semibold text-coral-text uppercase">{new Intl.DateTimeFormat(loc, { month: "short" }).format(d)}</span>
      <span className="font-headline text-headline-md font-bold leading-none">{new Intl.DateTimeFormat(loc, { day: "numeric" }).format(d)}</span>
    </span>
  );
}

export function EventCard({ e, lang, coverImage }: { e: EventRow; lang: Locale; coverImage?: string }) {
  const left = Math.max(0, e.capacity - e.registered);
  const t = getDictionary(lang).common;
  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <Link href={`/${lang}/events/${e.slug}`} className="group flex h-full flex-col">
        {coverImage && (
          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-outline bg-panel">
            <Image
              src={coverImage}
              alt={pick(e, "title", lang)}
              width={960}
              height={540}
              unoptimized
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="flex flex-1 items-start gap-base p-lg">
          <DateBlock iso={e.starts_at} lang={lang} />
          <div className="min-w-0 flex-1">
            <p className="text-label-md font-medium text-on-surface-subtle">
              {/* An online event's city and format are both "Online"; say it once. */}
              {[label(EVENT_TYPES, e.type, lang), label(CITIES, e.city, lang), e.city === "online" && e.format === "online" ? null : label(EVENT_FORMATS, e.format, lang)].filter(Boolean).join(" · ")}
            </p>
            <h3 className="mt-1 font-headline text-title-md text-on-surface group-hover:underline group-hover:underline-offset-4">
              {pick(e, "title", lang)} <SampleTag show={e.is_sample} lang={lang} />
            </h3>
            <p className="mt-xs line-clamp-2 text-body-md text-on-surface-muted">{pick(e, "summary", lang)}</p>
            <p className="mt-sm font-headline text-label-md text-on-surface-subtle tabular-nums">
              {formatDate(e.starts_at, lang, { weekday: "short", hour: "2-digit", minute: "2-digit" })} ·{" "}
              {left > 0 ? plural(left, lang, COUNTS[lang].seatsLeft) : t.full}
            </p>
          </div>
        </div>
      </Link>
    </MagneticSurface>
  );
}

export function DeadlinePill({ deadline, lang }: { deadline: string; lang: Locale }) {
  const t = getDictionary(lang).common;
  const n = daysUntil(deadline);
  const text = n < 0 ? t.closed : n === 0 ? t.closesToday : plural(n, lang, COUNTS[lang].daysLeft);
  // Urgency by colour as well as the day count (never colour alone): ≤7 days red, ≤21 amber, later green.
  const tone =
    n < 0 ? "bg-panel text-on-surface-subtle"
    : n <= 7 ? "bg-error-tint text-error"
    : n <= 21 ? "bg-warning-tint text-warning"
    : "bg-success-tint text-success";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-headline text-label-md font-medium tabular-nums ${tone}`}
    >
      <Clock className="size-3.5" aria-hidden /> {text}
    </span>
  );
}

export function OpportunityCard({ o, lang, actionSlot }: { o: Opportunity; lang: Locale; actionSlot?: React.ReactNode }) {
  const t = getDictionary(lang).common;
  return (
    <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface transition-colors duration-200 hover:border-outline-strong/60">
      <article className="flex h-full flex-col justify-between gap-md p-lg">
        <div>
          <div className="flex items-start justify-between gap-sm">
            <p className="font-headline text-label-md font-semibold text-coral-text">
              {label(OPPORTUNITY_CATEGORIES, o.category, lang)}
            </p>
            <DeadlinePill deadline={o.deadline} lang={lang} />
          </div>
          <h3 className="mt-sm font-headline text-title-md text-on-surface">
            <Link href={`/${lang}/opportunities/${o.id}`} className="hover:underline hover:underline-offset-4">{pick(o, "title", lang)}</Link>{" "}
            <SampleTag show={o.is_sample} lang={lang} />
          </h3>
          <p className="mt-1 text-label-md font-medium text-on-surface-subtle">
            {o.startup_slug ? (
              <Link className="hover:text-on-surface hover:underline" href={`/${lang}/startups/${o.startup_slug}`}>{o.org_name}</Link>
            ) : (
              o.org_name
            )}{" "}
            · {label(CITIES, o.city, lang)}{o.stage in STAGES ? <> · {label(STAGES, o.stage, lang)}</> : null}
          </p>
          <p className="mt-sm line-clamp-2 text-body-md text-on-surface-muted">{pick(o, "description", lang)}</p>
        </div>
        <div className="flex items-center justify-between gap-sm border-t border-outline pt-md">
          <span className="font-headline text-label-md text-on-surface-subtle tabular-nums">
            {t.deadline}: {formatDate(o.deadline, lang)}
          </span>
          <div className="flex items-center gap-xs">
          {actionSlot}
          {o.apply_mode === "native" ? (
            <Link href={`/${lang}/opportunities/${o.id}/apply`} className="btn-ghost min-h-9 px-md py-1 text-label-md shrink-0">
              {t.apply}
            </Link>
          ) : (
            <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-9 px-md py-1 text-label-md shrink-0">
              {t.apply}
            </a>
          )}
          </div>
        </div>
      </article>
    </MagneticSurface>
  );
}

export function PageHeader({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-base pb-xl pt-2xl md:flex-row md:items-end md:justify-between">
      <div className="min-w-0 max-w-[42rem]">
        <h1 className="font-headline text-headline-lg text-deep-teal">{title}</h1>
        {intro && <p className="mt-sm text-body-lg text-on-surface-muted text-pretty">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "success" | "error" | "warning"; children: React.ReactNode }) {
  const styles = {
    info: "bg-teal-tint text-deep-teal",
    success: "bg-success-tint text-success",
    error: "bg-error-tint text-error",
    warning: "bg-warning-tint text-warning",
  }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-md px-base py-md text-body-md ${styles}`}>{children}</div>;
}

export function EmptyState({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-md rounded-lg border border-dashed border-outline-strong bg-surface-subtle p-xl text-center text-body-md text-on-surface-subtle">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function RequiredNote({ lang }: { lang: Locale }) {
  return (
    <p className="text-label-md text-on-surface-subtle">
      <span className="text-coral-text" aria-hidden>*</span> {lang === "ar" ? "حقل مطلوب" : "Required field"}
    </p>
  );
}
