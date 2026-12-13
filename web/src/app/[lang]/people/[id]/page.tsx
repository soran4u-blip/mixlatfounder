import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Lock, MapPin, BadgeCheck } from "lucide-react";
import { getDictionary, isLocale, pick } from "@/lib/i18n";
import { canViewPerson, getPerson, personStartups } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";
import { CITIES, label } from "@/lib/taxonomy";
import { StartupLogo, VerificationBadge } from "@/components/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/people/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const p = getPerson(Number(id));
  // Only public profiles get a real title and may be indexed.
  if (!p || p.visibility !== "public") return { title: getDictionary(lang).people.kinds.member, robots: { index: false } };
  return { title: p.name, description: p.headline ?? undefined };
}

export default async function PersonPage({ params }: PageProps<"/[lang]/people/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const p = getPerson(Number(id));
  if (!p) notFound();
  const viewer = await getCurrentUser();

  if (!canViewPerson(p, viewer)) {
    const members = p.visibility === "members";
    return (
      <div className="container-page flex max-w-[40rem] flex-col items-center py-3xl text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-panel"><Lock className="size-6" aria-hidden /></span>
        <h1 className="mt-base font-headline text-headline-md">{members ? t.people.membersTitle : t.people.privateTitle}</h1>
        <p className="mt-sm text-body-md text-on-surface-muted">{members ? t.people.membersBody : t.people.privateBody}</p>
        {members && <Link href={`/${lang}/login?next=/${lang}/people/${p.id}`} className="btn-primary mt-lg">{t.nav.signIn}</Link>}
      </div>
    );
  }

  const startups = personStartups(p.id);
  const initials = p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="container-page py-2xl">
      <header className="flex flex-col gap-base sm:flex-row sm:items-center">
        <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-full bg-deep-teal font-headline text-headline-md text-cream">{initials}</span>
        <div>
          <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">{t.people.kinds[p.kind ?? "member"]}</p>
          <h1 className="font-headline text-headline-lg">{p.name}</h1>
          {p.founder_verification === "verified" && <span className="chip mt-xs text-success"><BadgeCheck className="size-4" aria-hidden /> {t.fver.badge}</span>}
          {p.headline && <p className="text-body-lg text-on-surface-muted">{p.headline}</p>}
          {p.city && p.city in CITIES && <p className="mt-xs inline-flex items-center gap-xs text-body-md text-on-surface-subtle"><MapPin className="size-4" aria-hidden />{label(CITIES, p.city, lang)}</p>}
          <div className="mt-sm flex flex-wrap items-center gap-xs">
            {!!p.open_to_work && <span className="chip border-success text-success">{t.people.openToWork}</span>}
            {p.cv_url && <a href={p.cv_url} target="_blank" rel="noopener noreferrer nofollow" className="btn-ghost min-h-9 text-label-md">{t.people.cv}</a>}
          </div>
        </div>
      </header>
      <div className="mt-xl grid gap-lg lg:grid-cols-[1.2fr_1fr]">
        <section className="card">
          <h2 className="font-headline text-title-lg">{t.startups.about}</h2>
          <p className="mt-sm whitespace-pre-line text-body-md text-on-surface-muted">{p.bio || t.people.noBio}</p>
          {p.skills && (
            <>
              <h3 className="mt-lg font-headline text-title-md">{t.people.skills}</h3>
              <ul className="mt-xs flex flex-wrap gap-xs">{p.skills.split(", ").map((k) => <li key={k} className="chip">{k}</li>)}</ul>
            </>
          )}
        </section>
        {startups.length > 0 && (
          <section className="card">
            <h2 className="font-headline text-title-lg">{t.people.startups}</h2>
            <ul className="mt-sm flex flex-col gap-sm">
              {startups.map((s) => (
                <li key={s.id}>
                  <Link href={`/${lang}/startups/${s.slug}`} className="flex items-center gap-sm rounded-md p-xs hover:bg-surface-subtle">
                    <StartupLogo s={s} />
                    <span className="flex-1">
                      <span className="block font-headline text-title-md">{pick(s, "name", lang)}</span>
                      {s.title && <span className="text-label-md text-on-surface-subtle">{s.title}</span>}
                    </span>
                    <VerificationBadge status={s.verification} lang={lang} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
