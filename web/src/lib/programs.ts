/**
 * Shared types and default/sample data for the Programs hub (mentors, media, cohorts, readiness).
 * Runtime data lives in SQLite (`mentors`, `media_items`, `cohorts`) and is managed in Admin -> Programs.
 */
export type Mentor = {
  id: string;
  userId?: number | null;
  nameEn: string;
  nameAr: string;
  initialsEn: string;
  initialsAr: string;
  roleEn: string;
  roleAr: string;
  expertise: "legal" | "finance" | "tech" | "operations";
  city: string;
  bioEn: string;
  bioAr: string;
  availabilityEn: string;
  availabilityAr: string;
  brandColor: string;
  status?: string;
  isSample?: number;
  /** What the person sent when applying to mentor (admins only). */
  evidence?: string | null;
};

export type MediaItem = {
  id: string;
  kind: string;
  kindEn: string;
  kindAr: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  guestOrAuthor: string;
  guestOrAuthorAr: string;
  durationOrRead: string;
  durationOrReadAr: string;
  publishedAt: string;
  sponsored: boolean;
  coverImage: string;
  url?: string | null;
  status?: string;
  isSample?: number;
};

export type Cohort = {
  id: number;
  slug: string;
  partnerId: number | null;
  partnerNameEn?: string | null;
  partnerNameAr?: string | null;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  city: string;
  stage: string;
  deadline: string;
  startsAt: string | null;
  status: string;
  isSample: number;
};

export const READINESS_ITEM_IDS = ["reg", "unit", "deck", "metrics", "legal"] as const;
export type ReadinessItemId = (typeof READINESS_ITEM_IDS)[number];

export const DEFAULT_MENTORS: Mentor[] = [
  {
    id: "mnt-1",
    nameEn: "Noor Al-Kubaisi",
    nameAr: "نور الكبيسي",
    initialsEn: "NK",
    initialsAr: "نك",
    roleEn: "Corporate Counsel & Regulatory Advisor · Baghdad",
    roleAr: "مستشارة قانونية وتنظيمية للشركات · بغداد",
    expertise: "legal",
    city: "baghdad",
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
    initialsEn: "SK",
    initialsAr: "سخ",
    roleEn: "Payments & CFO Advisor · Erbil",
    roleAr: "مستشار مالي ومدفوعات رقمية · أربيل",
    expertise: "finance",
    city: "erbil",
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
    initialsEn: "RB",
    initialsAr: "رب",
    roleEn: "Principal Systems Architect · Sulaymaniyah",
    roleAr: "مهندسة أنظمة ومعمارية برمجيات · السليمانية",
    expertise: "tech",
    city: "sulaymaniyah",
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
    initialsEn: "OB",
    initialsAr: "عب",
    roleEn: "B2B Distribution & Logistics Lead · Basra",
    roleAr: "خبير التوسع التجاري واللوجستيات · البصرة",
    expertise: "operations",
    city: "basra",
    bioEn: "Specializes in merchant field operations, cash-on-delivery risk reduction, and cross-governorate fleet scaling.",
    bioAr: "متخصص في العمليات الميدانية للتجّار وتقليل مخاطر الدفع عند الاستلام والتوسع بين المحافظات.",
    availabilityEn: "2 slots / week",
    availabilityAr: "جلستان أسبوعيًا",
    brandColor: "#A83A0C",
  },
];

export const DEFAULT_MEDIA_ITEMS: MediaItem[] = [
  {
    id: "med-1",
    kind: "podcast",
    kindEn: "The Mixlat Show",
    kindAr: "برنامج ميكسلات",
    titleEn: "The Mixlat Show Ep. 04 — Building Merchant Trust in Baghdad",
    titleAr: "برنامج ميكسلات شو ٤ — بناء ثقة التجّار في بغداد",
    summaryEn: "Sara Al-Hassan breaks down how Tigris Pay moved from doorstep demos to 1,400 daily settling merchants.",
    summaryAr: "تستعرض سارة الحسن رحلة دجلة باي من العروض الميدانية إلى أكثر من ١,٤٠٠ متجر نشط يوميًا.",
    guestOrAuthor: "Sara Al-Hassan · Tigris Pay",
    guestOrAuthorAr: "سارة الحسن · دجلة باي",
    durationOrRead: "28 min listen",
    durationOrReadAr: "٢٨ دقيقة استماع",
    publishedAt: "2026-12-03",
    sponsored: false,
    coverImage: "/images/mixlat_founders_collaboration_1796931696307.webp",
  },
  {
    id: "med-2",
    kind: "report",
    kindEn: "Ecosystem Report",
    kindAr: "تقرير المنظومة",
    titleEn: "Iraq Startup Landscape & Funding Reality Brief (2026)",
    titleAr: "موجز مشهد الشركات الناشئة والتمويل في العراق (٢٠٢٦)",
    summaryEn: "Practical data on why early teams are prioritizing revenue efficiency, development-finance grants, and B2B pilots.",
    summaryAr: "قراءة عملية لتوجه الفرق الناشئة نحو الكفاءة التشغيلية والمنح التنموية والشراكات المؤسسية.",
    guestOrAuthor: "Mixlat Research Desk",
    guestOrAuthorAr: "فريق أبحاث ميكسلات",
    durationOrRead: "7 min read",
    durationOrReadAr: "٧ دقائق قراءة",
    publishedAt: "2026-11-25",
    sponsored: false,
    coverImage: "/images/mixlat_hub_architecture_1796931697258.webp",
  },
  {
    id: "med-3",
    kind: "toolkit",
    kindEn: "Legal Toolkit",
    kindAr: "دليل قانوني",
    titleEn: "Bilingual Company Registration & KRI Dual-Filing Checklist",
    titleAr: "دليل تسجيل الشركات وحماية العلامة التجارية في بغداد وأربيل",
    summaryEn: "Step-by-step preparation guide covering MOT online filings, partner affiliations, and trademark protection.",
    summaryAr: "دليل تطبيقي يغطي خطوات التسجيل الرسمي، انتساب الحاضنات، وحماية العلامة التجارية.",
    guestOrAuthor: "Baghdad Tech Commons Legal Clinic",
    guestOrAuthorAr: "العيادة القانونية في بغداد تك كومنز",
    durationOrRead: "5 min read",
    durationOrReadAr: "٥ دقائق قراءة",
    publishedAt: "2026-11-12",
    sponsored: true,
    coverImage: "/images/mixlat_erbil_workshop_1796931697059.webp",
  },
];

export const DEFAULT_COHORTS = [
  {
    slug: "baghdad-fintech-commerce-2027",
    titleEn: "Baghdad Fintech & Digital Commerce Cohort",
    titleAr: "دفعة بغداد للتقنية المالية والتجارة الرقمية",
    summaryEn: "10-week operational clinic covering CBI compliance, IQD/USD unit economics, and enterprise merchant pilots.",
    summaryAr: "عيادة تشغيلية لمدة ١٠ أسابيع تغطي الامتثال المالي، اقتصاديات الوحدة، والشراكات التجارية.",
    city: "baghdad",
    stage: "mvp",
    deadline: "2027-03-15",
    startsAt: "2027-04-05",
  },
  {
    slug: "erbil-scale-accelerator-2027",
    titleEn: "Erbil Cross-Governorate Scale Accelerator",
    titleAr: "مسرّعة أربيل للتوسع بين المحافظات",
    summaryEn: "Hands-on product localization, KRI/federal dual-filing readiness, and regional buyer introductions.",
    summaryAr: "دعم عملي لتوطين المنتجات، الجاهزية القانونية في الإقليم والمركز، والتشبيك مع المشترين.",
    city: "erbil",
    stage: "early",
    deadline: "2027-04-01",
    startsAt: "2027-04-20",
  },
] as const;

export const MENTORS = DEFAULT_MENTORS;
export const MEDIA_ITEMS = DEFAULT_MEDIA_ITEMS;
export const MENTOR_IDS = new Set(DEFAULT_MENTORS.map((m) => m.id));
