import Link from "next/link";
import Image from "next/image";
import { imageUrl } from "@/lib/image-url";
import { BadgeCheck, Clock, MapPin, ShieldQuestion } from "lucide-react";
import { getDictionary, type Locale, pick, formatDate } from "@/lib/i18n";
import { CITIES, EVENT_FORMATS, EVENT_TYPES, OPPORTUNITY_CATEGORIES, SECTORS, STAGES, label } from "@/lib/taxonomy";
import { daysUntil, type EventRow, type Opportunity, type Startup } from "@/lib/data";

export function VerificationBadge({ status, lang }: { status: string; lang: Locale }) {
  const t = getDictionary(lang).common;
  if (status === "verified") {
    return (
      <span className="inline-flex shrink-0 items-center gap-xs rounded-full bg-teal-tint px-md py-xs font-headline text-label-md text-deep-teal">
        <BadgeCheck className="size-3.5" aria-hidden /> {t.verified}
      </span>
    );
  }
  const text = status === "pending" ? t.pending : status === "rejected" ? t.rejected : t.selfReported;
  return (
    <span className="inline-flex shrink-0 items-center gap-xs rounded-full bg-surface-subtle px-md py-xs font-headline text-label-md text-on-surface-subtle">
      <ShieldQuestion className="size-3.5" aria-hidden /> {text}
    </span>
  );
}

export function SampleTag({ show, lang }: { show: number | boolean; lang: Locale }) {
  if (!show) return null;
  return (
    <span className="rounded-full bg-warning-tint px-sm py-0.5 font-headline text-label-md text-warning">
      {getDictionary(lang).common.sample}
    </span>
  );
}

export function StartupLogo({ s, size = "md" }: { s: Pick<Startup, "name_en" | "brand_color"> & { logo?: string | null }; size?: "md" | "lg" }) {
  const initials = s.name_en.split(" ").map((w) => w[0]).slice(0, 2).join("");
  const cls = size === "lg" ? "size-16 text-headline-md rounded-lg" : "size-12 text-title-md rounded-md";
  const src = imageUrl(s.logo);
  if (src) {
    // Already re-encoded to small WebP on upload, so no runtime optimisation is needed.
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
    <Link href={`/${lang}/startups/${s.slug}`} className="card-link flex h-full flex-col gap-base">
      <div className="flex min-w-0 items-center gap-md">
        <StartupLogo s={s} />
        <div className="min-w-0">
          <h3 className="truncate font-headline text-title-lg text-on-surface">{pick(s, "name", lang)}</h3>
          <p className="flex items-center gap-xs text-body-md text-on-surface-subtle">
            <MapPin className="size-3.5" aria-hidden /> {label(CITIES, s.city, lang)}
          </p>
        </div>
      </div>
      <div><VerificationBadge status={s.verification} lang={lang} /></div>
      <p className="line-clamp-2 flex-1 text-body-md text-on-surface-muted">{pick(s, "tagline", lang)}</p>
      <div className="flex flex-wrap items-center gap-sm border-t border-outline pt-md">
        <span className="chip">{label(SECTORS, s.sector, lang)}</span>
        <span className="chip">{label(STAGES, s.stage, lang)}</span>
        <SampleTag show={s.is_sample} lang={lang} />
      </div>
    </Link>
  );
}

export function DateBlock({ iso, lang }: { iso: string; lang: Locale }) {
  const d = new Date(iso);
  const loc = lang === "ar" ? "ar-IQ" : "en-GB";
  return (
    <span className="flex size-16 shrink-0 flex-col items-center justify-center rounded-md bg-teal-tint text-deep-teal tabular-nums">
      <span className="font-headline text-label-md uppercase">{new Intl.DateTimeFormat(loc, { month: "short" }).format(d)}</span>
      <span className="font-headline text-headline-md leading-none">{new Intl.DateTimeFormat(loc, { day: "numeric" }).format(d)}</span>
    </span>
  );
}

export function EventCard({ e, lang }: { e: EventRow; lang: Locale }) {
  const left = Math.max(0, e.capacity - e.registered);
  const t = getDictionary(lang).common;
  return (
    <Link href={`/${lang}/events/${e.slug}`} className="card-link flex items-center gap-base">
      <DateBlock iso={e.starts_at} lang={lang} />
      <div className="min-w-0 flex-1">
        <h3 className="font-headline text-title-md text-on-surface">{pick(e, "title", lang)}</h3>
        <p className="text-body-md text-on-surface-subtle">
          {label(EVENT_TYPES, e.type, lang)} · {label(CITIES, e.city, lang)} · {label(EVENT_FORMATS, e.format, lang)}
        </p>
        <p className="mt-xs font-headline text-label-md text-on-surface-subtle tabular-nums">
          {formatDate(e.starts_at, lang, { weekday: "short", hour: "2-digit", minute: "2-digit" })} ·{" "}
          {left > 0 ? `${left} ${t.seats}` : t.full}
        </p>
      </div>
      <SampleTag show={e.is_sample} lang={lang} />
    </Link>
  );
}

export function DeadlinePill({ deadline, lang }: { deadline: string; lang: Locale }) {
  const t = getDictionary(lang).common;
  const n = daysUntil(deadline);
  const urgent = n <= 7;
  const text = n < 0 ? t.closed : n === 0 ? t.closesToday : `${n} ${n === 1 ? t.dayLeft : t.daysLeft}`;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-xs rounded-full px-md py-xs font-headline text-label-md tabular-nums ${
        urgent ? "bg-coral-tint text-coral-text" : "bg-surface-subtle text-on-surface-muted"
      }`}
    >
      <Clock className="size-3.5" aria-hidden /> {text}
    </span>
  );
}

export function OpportunityCard({ o, lang }: { o: Opportunity; lang: Locale }) {
  const t = getDictionary(lang).common;
  return (
    <article className="card flex flex-col gap-md">
      <div className="flex items-start justify-between gap-sm">
        <div className="min-w-0">
          <p className="font-headline text-label-md uppercase text-coral-text">{label(OPPORTUNITY_CATEGORIES, o.category, lang)}</p>
          <h3 className="font-headline text-title-md text-on-surface">{pick(o, "title", lang)}</h3>
          <p className="text-body-md text-on-surface-subtle">
            {o.startup_slug ? (
              <Link className="hover:text-deep-teal hover:underline" href={`/${lang}/startups/${o.startup_slug}`}>{o.org_name}</Link>
            ) : (
              o.org_name
            )}{" "}
            · {label(CITIES, o.city, lang)}
          </p>
        </div>
        <DeadlinePill deadline={o.deadline} lang={lang} />
      </div>
      <p className="line-clamp-2 text-body-md text-on-surface-muted">{pick(o, "description", lang)}</p>
      <div className="flex items-center justify-between gap-sm border-t border-outline pt-md">
        <span className="font-headline text-label-md text-on-surface-subtle tabular-nums">
          {t.deadline}: {formatDate(o.deadline, lang)} <SampleTag show={o.is_sample} lang={lang} />
        </span>
        {o.apply_mode === "native" ? (
          <Link href={`/${lang}/opportunities/${o.id}/apply`} className="btn-ghost shrink-0">{t.apply}</Link>
        ) : (
          <a href={o.apply_url} target="_blank" rel="noopener noreferrer" className="btn-ghost shrink-0">
            {t.apply}
          </a>
        )}
      </div>
    </article>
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

/** Empty states say what happened and offer the next step (NN/g, SAP Fiori). */
export function EmptyState({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-md rounded-lg border border-dashed border-outline-strong bg-surface-subtle p-xl text-center text-body-md text-on-surface-subtle">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Explains the required-field marker once, at the top of the form. */
export function RequiredNote({ lang }: { lang: Locale }) {
  return (
    <p className="text-label-md text-on-surface-subtle">
      <span className="text-coral-text" aria-hidden>*</span> {lang === "ar" ? "حقل مطلوب" : "Required field"}
    </p>
  );
}
