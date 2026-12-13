"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";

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
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener("mixlat-local-store", handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("mixlat-local-store", handler);
  };
}

function writeStoredList(key: string, next: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event("mixlat-local-store"));
  } catch {
    // Ignore storage errors.
  }
}

function useStoredList(key: string): [string[], (next: string[]) => void] {
  const list = useSyncExternalStore(
    subscribeStorage,
    () => getStoredList(key),
    () => EMPTY_LIST,
  );
  return [list, (next: string[]) => writeStoredList(key, next)];
}
import { CheckCircle2, Circle, ShieldAlert } from "lucide-react";
import { getDictionary, type Locale } from "@/lib/i18n";
import { MagneticSurface, TolanReveal } from "@/components/motion";

type Mentor = {
  id: string;
  nameEn: string;
  nameAr: string;
  roleEn: string;
  roleAr: string;
  expertise: "legal" | "finance" | "tech" | "operations";
  bioEn: string;
  bioAr: string;
  availabilityEn: string;
  availabilityAr: string;
  brandColor: string;
};

type MediaItem = {
  id: string;
  kindEn: string;
  kindAr: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  guestOrAuthor: string;
  durationOrRead: string;
  publishedAt: string;
  sponsored: boolean;
  coverImage: string;
};

const MENTORS: Mentor[] = [
  {
    id: "mnt-1",
    nameEn: "Noor Al-Kubaisi",
    nameAr: "نور الكبيسي",
    roleEn: "Corporate Counsel & Regulatory Advisor · Baghdad",
    roleAr: "مستشارة قانونية وتنظيمية للشركات · بغداد",
    expertise: "legal",
    bioEn: "Advises Iraqi tech startups on Ministry of Trade registration, CMC platform compliance, and founder equity agreements.",
    bioAr: "ترشد الشركات التقنية العراقية في تسجيل الشركات والامتثال لهيئة الإعلام والاتصالات واتفاقيات المؤسسين.",
    availabilityEn: "2 slots / week",
    availabilityAr: "جلستان أسبوعيًا",
    brandColor: "#131313",
  },
  {
    id: "mnt-2",
    nameEn: "Sarmad Al-Khafaji",
    nameAr: "سرمد الخفاجي",
    roleEn: "Payments & CFO Advisor · Erbil",
    roleAr: "مستشار مالي ومدفوعات رقمية · أربيل",
    expertise: "finance",
    bioEn: "Helps seed founders build IQD/USD unit economics, CBI-aligned settlement flows, and clean financial data rooms.",
    bioAr: "يساعد المؤسسين على بناء اقتصاديات الوحدة بالدينار والدولار وإعداد غرف البيانات المالية.",
    availabilityEn: "1 slot / week",
    availabilityAr: "جلسة أسبوعيًا",
    brandColor: "#1F5132",
  },
  {
    id: "mnt-3",
    nameEn: "Rawa Barzani",
    nameAr: "راوة بارزاني",
    roleEn: "Principal Systems Architect · Sulaymaniyah",
    roleAr: "مهندسة أنظمة ومعمارية برمجيات · السليمانية",
    expertise: "tech",
    bioEn: "Guides teams on offline-resilient mobile apps, Arabic RTL accessibility, and reliable cloud/local deployment.",
    bioAr: "تدعم الفرق في بناء تطبيقات تعمل بكفاءة مع ضعف الشبكة وواجهات RTL عالية الموثوقية.",
    availabilityEn: "3 slots / week",
    availabilityAr: "٣ جلسات أسبوعيًا",
    brandColor: "#543D7A",
  },
  {
    id: "mnt-4",
    nameEn: "Omar Al-Basri",
    nameAr: "عمر البصري",
    roleEn: "B2B Distribution & Logistics Lead · Basra",
    roleAr: "خبير التوسع التجاري واللوجستيات · البصرة",
    expertise: "operations",
    bioEn: "Specializes in merchant field operations, cash-on-delivery risk reduction, and cross-governorate fleet scaling.",
    bioAr: "متخصص في العمليات الميدانية للتجّار وتقليل مخاطر الدفع عند الاستلام والتوسع بين المحافظات.",
    availabilityEn: "2 slots / week",
    availabilityAr: "جلستان أسبوعيًا",
    brandColor: "#A83A0C",
  },
];

const MEDIA_ITEMS: MediaItem[] = [
  {
    id: "med-1",
    kindEn: "The Mixlat Show",
    kindAr: "برنامج ميكسلات",
    titleEn: "The Mixlat Show Ep. 04 — Building Merchant Trust in Baghdad",
    titleAr: "برنامج ميكسلات شو ٤ — بناء ثقة التجّار في بغداد",
    summaryEn: "Sara Al-Hassan breaks down how Tigris Pay moved from doorstep demos to 1,400 daily settling merchants.",
    summaryAr: "تستعرض سارة الحسن رحلة دجلة باي من العروض الميدانية إلى أكثر من ١,٤٠٠ متجر نشط يوميًا.",
    guestOrAuthor: "Sara Al-Hassan · Tigris Pay",
    durationOrRead: "28 min listen",
    publishedAt: "2026-12-03",
    sponsored: false,
    coverImage: "/images/mixlat_founders_collaboration_1796931696307.webp",
  },
  {
    id: "med-2",
    kindEn: "Ecosystem Report",
    kindAr: "تقرير المنظومة",
    titleEn: "Iraq Startup Landscape & Funding Reality Brief (2026)",
    titleAr: "موجز مشهد الشركات الناشئة والتمويل في العراق (٢٠٢٦)",
    summaryEn: "Practical data on why early teams are prioritizing revenue efficiency, development-finance grants, and B2B pilots.",
    summaryAr: "قراءة عملية لتوجه الفرق الناشئة نحو الكفاءة التشغيلية والمنح التنموية والشراكات المؤسسية.",
    guestOrAuthor: "Mixlat Research Desk",
    durationOrRead: "7 min read",
    publishedAt: "2026-11-25",
    sponsored: false,
    coverImage: "/images/mixlat_hub_architecture_1796931697258.webp",
  },
  {
    id: "med-3",
    kindEn: "Legal Toolkit",
    kindAr: "دليل قانوني",
    titleEn: "Bilingual Company Registration & KRI Dual-Filing Checklist",
    titleAr: "دليل تسجيل الشركات وحماية العلامة التجارية في بغداد وأربيل",
    summaryEn: "Step-by-step preparation guide covering MOT online filings, partner affiliations, and trademark protection.",
    summaryAr: "دليل تطبيقي يغطي خطوات التسجيل الرسمي، انتساب الحاضنات، وحماية العلامة التجارية.",
    guestOrAuthor: "Baghdad Tech Commons Legal Clinic",
    durationOrRead: "5 min read",
    publishedAt: "2026-11-12",
    sponsored: true,
    coverImage: "/images/mixlat_erbil_workshop_1796931697059.webp",
  },
];

type SubTab = "mentors" | "media" | "ventures";

export function ProgramsHub({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).programs;
  const [subTab, setSubTab] = useState<SubTab>("mentors");
  const [expertiseFilter, setExpertiseFilter] = useState<string>("all");
  const [openMentorId, setOpenMentorId] = useState<string | null>(null);
  const [founderName, setFounderName] = useState("");
  const [startupName, setStartupName] = useState("");
  const [founderEmail, setFounderEmail] = useState("");
  const [topic, setTopic] = useState("");
  const [mentorMsg, setMentorMsg] = useState<string | null>(null);

  const [mentorRequestIds, setMentorRequestIds] = useStoredList("mixlat_mentor_requests_v1");
  const [readinessChecked, setReadinessChecked] = useStoredList("mixlat_readiness_v1");

  const activeCount = mentorRequestIds.length;
  const capReached = activeCount >= 2;

  const filteredMentors = MENTORS.filter(
    (m) => expertiseFilter === "all" || m.expertise === expertiseFilter,
  );

  const handleRequestSubmit = (e: React.FormEvent, mentorId: string) => {
    e.preventDefault();
    if (capReached) {
      setMentorMsg(t.capReached);
      return;
    }
    const next = Array.from(new Set([...mentorRequestIds, mentorId]));
    setMentorRequestIds(next);

    setMentorMsg(t.mentorshipRequested);
    setOpenMentorId(null);
    setFounderName("");
    setStartupName("");
    setFounderEmail("");
    setTopic("");
  };

  const toggleReadinessItem = (id: string) => {
    const next = readinessChecked.includes(id)
      ? readinessChecked.filter((item) => item !== id)
      : [...readinessChecked, id];
    setReadinessChecked(next);

  };

  const completedCount = readinessChecked.length;
  const totalReadiness = t.readinessItems.length;

  return (
    <div className="pb-2xl">
      <div className="flex flex-wrap items-center gap-2 border-b border-outline pb-5">
        {(
          [
            ["mentors", t.tabs.mentors],
            ["media", t.tabs.media],
            ["ventures", t.tabs.ventures],
          ] as const
        ).map(([key, labelText]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`min-h-10 rounded-full px-5 py-1.5 font-headline text-label-lg transition-colors whitespace-nowrap ${
              subTab === key
                ? "bg-on-surface text-cream"
                : "border border-outline bg-surface text-on-surface-muted hover:text-on-surface"
            }`}
          >
            {labelText}
          </button>
        ))}
      </div>

      {subTab === "mentors" && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {(["all", "legal", "finance", "tech", "operations"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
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
            <p className="text-label-md font-medium text-on-surface-muted tabular-nums">
              {t.activeCapNote} <strong className="text-on-surface">{activeCount} / 2</strong>
            </p>
          </div>

          {mentorMsg && (
            <div role="status" className="rounded-2xl bg-success-tint p-4 text-body-md font-medium text-success">
              {mentorMsg}
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {filteredMentors.map((mentor, idx) => {
              const isFormOpen = openMentorId === mentor.id;
              const alreadyRequested = mentorRequestIds.includes(mentor.id);
              return (
                <TolanReveal key={mentor.id} delay={idx * 0.05}>
                  <MagneticSurface className="h-full rounded-2xl border border-outline bg-surface p-6">
                    <div className="flex items-start gap-4">
                      <span
                        className="flex size-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-cream"
                        style={{ backgroundColor: mentor.brandColor }}
                        aria-hidden="true"
                      >
                        {mentor.nameEn.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-headline text-title-md font-semibold text-on-surface">
                          {lang === "ar" ? mentor.nameAr : mentor.nameEn}
                        </h2>
                        <p className="text-label-md text-on-surface-subtle">
                          {lang === "ar" ? mentor.roleAr : mentor.roleEn}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 flex-1 text-body-md text-on-surface-muted">
                      {lang === "ar" ? mentor.bioAr : mentor.bioEn}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">
                      <span className="text-label-md font-medium text-on-surface-subtle">
                        {t.expertiseLabels[mentor.expertise]} ·{" "}
                        {lang === "ar" ? mentor.availabilityAr : mentor.availabilityEn}
                      </span>
                      <button
                        type="button"
                        disabled={capReached && !isFormOpen}
                        onClick={() => {
                          setMentorMsg(null);
                          setOpenMentorId(isFormOpen ? null : mentor.id);
                        }}
                        className="btn-ghost min-h-9 px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                      >
                        {alreadyRequested
                          ? t.mentorshipRequested
                          : capReached
                          ? t.capReached
                          : t.requestMentorship}
                      </button>
                    </div>

                    {isFormOpen && (
                      <form
                        onSubmit={(e) => handleRequestSubmit(e, mentor.id)}
                        className="mt-4 space-y-3 rounded-2xl border border-outline bg-cream/60 p-4"
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            required
                            value={founderName}
                            onChange={(e) => setFounderName(e.target.value)}
                            placeholder={t.founderNamePh}
                            aria-label={t.founderNamePh}
                            className="field min-h-10 rounded-xl"
                          />
                          <input
                            value={startupName}
                            onChange={(e) => setStartupName(e.target.value)}
                            placeholder={t.startupNamePh}
                            aria-label={t.startupNamePh}
                            className="field min-h-10 rounded-xl"
                          />
                        </div>
                        <input
                          required
                          type="email"
                          value={founderEmail}
                          onChange={(e) => setFounderEmail(e.target.value)}
                          placeholder={t.emailPh}
                          aria-label={t.emailPh}
                          dir="ltr"
                          className="field min-h-10 rounded-xl"
                        />
                        <input
                          required
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder={t.topicPh}
                          aria-label={t.topicPh}
                          className="field min-h-10 rounded-xl"
                        />
                        <button type="submit" className="btn-primary min-h-10 px-5 text-xs">
                          {t.requestMentorship}
                        </button>
                      </form>
                    )}
                  </MagneticSurface>
                </TolanReveal>
              );
            })}
          </div>
        </div>
      )}

      {subTab === "media" && (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {MEDIA_ITEMS.map((ep, idx) => (
            <TolanReveal key={ep.id} delay={idx * 0.06}>
              <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-outline bg-surface">
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-outline bg-panel">
                  <Image
                    src={ep.coverImage}
                    alt={lang === "ar" ? ep.titleAr : ep.titleEn}
                    width={960}
                    height={540}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <p className="text-label-md font-semibold text-coral-text">
                      {lang === "ar" ? ep.kindAr : ep.kindEn} · {ep.durationOrRead}
                    </p>
                    <h2 className="mt-2 font-headline text-title-md font-semibold text-on-surface">
                      {lang === "ar" ? ep.titleAr : ep.titleEn}
                    </h2>
                    <p className="mt-2 text-body-md text-on-surface-muted">
                      {lang === "ar" ? ep.summaryAr : ep.summaryEn}
                    </p>
                  </div>
                  <div className="mt-5 border-t border-outline pt-4 text-label-md text-on-surface-subtle">
                    <p>
                      {ep.guestOrAuthor} · <span className="tabular-nums">{ep.publishedAt}</span>
                    </p>
                    {ep.sponsored && (
                      <p className="mt-1 font-semibold text-warning">{t.sponsoredLabel}</p>
                    )}
                  </div>
                </div>
              </article>
            </TolanReveal>
          ))}
        </div>
      )}

      {subTab === "ventures" && (
        <div className="mt-8 space-y-6">
          <div className="flex items-start gap-3 rounded-2xl border border-outline bg-panel p-5 text-body-md text-on-surface-muted">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-coral-text" aria-hidden="true" />
            <p>{t.readinessFirewall}</p>
          </div>

          <div className="rounded-3xl border border-outline bg-surface p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-5">
              <h2 className="font-headline text-headline-md text-on-surface">{t.readinessTitle}</h2>
              <span className="text-label-lg font-semibold text-on-surface tabular-nums">
                {completedCount} / {totalReadiness}
              </span>
            </div>

            <div className="mt-6 space-y-3">
              {t.readinessItems.map((item) => {
                const checked = readinessChecked.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleReadinessItem(item.id)}
                    className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-start transition-colors ${
                      checked
                        ? "border-on-surface bg-cream/80"
                        : "border-outline bg-surface hover:border-outline-strong"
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
