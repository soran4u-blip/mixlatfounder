import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { COUNTS, getDictionary, isLocale, plural } from "@/lib/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listPeople } from "@/lib/data";
import { CITIES, label } from "@/lib/taxonomy";
import { first } from "@/lib/form-messages";
import { EmptyState, PageHeader } from "@/components/ui";
import { Select } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/[lang]/people">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).people.title, description: getDictionary(lang).people.intro } : {};
}

/** Directory of members who chose to be visible, with search by name, role or skill. */
export default async function PeoplePage({ params, searchParams }: PageProps<"/[lang]/people">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = getDictionary(lang);
  const user = await getCurrentUser();
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  const city = first(sp.city) ?? "";
  const kind = first(sp.kind) ?? "";
  const openToWork = first(sp.open) === "1";
  const people = listPeople({
    q,
    city: city in CITIES ? city : undefined,
    kind: kind in t.people.kinds ? kind : undefined,
    openToWork,
    signedIn: !!user,
  });
  const kinds = Object.fromEntries(
    Object.keys(t.people.kinds).map((k) => [k, { en: getDictionary("en").people.kinds[k], ar: getDictionary("ar").people.kinds[k] }]),
  );

  return (
    <div className="container-page">
      <PageHeader title={t.people.title} intro={t.people.intro} />
      <form className="card mb-lg grid gap-base sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end" role="search">
        <div>
          <label htmlFor="people-q" className="label">{t.people.search}</label>
          <input id="people-q" name="q" defaultValue={q} className="field" type="search" />
        </div>
        <Select label={t.common.city} name="city" options={CITIES} lang={lang} defaultValue={city} includeEmpty emptyLabel={t.common.all} />
        <Select label={t.people.roleLabel} name="kind" options={kinds} lang={lang} defaultValue={kind} includeEmpty emptyLabel={t.people.anyKind} />
        <button className="btn-primary">{t.common.showResults}</button>
        <label className="flex items-center gap-sm text-body-md sm:col-span-4">
          <input type="checkbox" name="open" value="1" defaultChecked={openToWork} className="size-5 accent-deep-teal" /> {t.people.onlyOpen}
        </label>
      </form>

      <section aria-live="polite">
        <h2 className="sr-only">{lang === "ar" ? "النتائج" : "Results"}</h2>
        <p className="mb-base font-headline text-label-lg text-on-surface-subtle tabular-nums">
          {plural(people.length, lang, COUNTS[lang].people)}
        </p>
        {people.length ? (
          <ul className="grid gap-base sm:grid-cols-2 lg:grid-cols-3">
            {people.map((p) => (
              <li key={p.id} className="card flex flex-col gap-xs">
                <p className="font-headline text-label-md uppercase tracking-wide text-coral-text">{t.people.kinds[p.kind ?? "member"]}</p>
                <Link href={`/${lang}/people/${p.id}`} className="font-headline text-title-md hover:underline">{p.name}</Link>
                {p.headline && <p className="text-body-md text-on-surface-muted">{p.headline}</p>}
                <p className="flex flex-wrap items-center gap-xs text-label-md text-on-surface-subtle">
                  {p.city && p.city in CITIES && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{label(CITIES, p.city, lang)}</span>}
                  {!!p.open_to_work && <span className="chip border-success text-success">{t.people.openToWork}</span>}
                </p>
                {p.skills && <p className="line-clamp-2 text-label-md text-on-surface-muted">{p.skills}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>{t.people.empty}</EmptyState>
        )}
        <p className="mt-lg text-label-md text-on-surface-subtle">{t.people.privateNote}</p>
      </section>
    </div>
  );
}
