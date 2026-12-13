// Standard taxonomy (plan §4.3). Keys are stored in the database; labels are bilingual.

export type Bilingual = { en: string; ar: string };

export const SECTORS: Record<string, Bilingual> = {
  fintech: { en: "Fintech", ar: "التقنية المالية" },
  healthtech: { en: "Healthtech", ar: "التقنية الصحية" },
  edtech: { en: "Edtech", ar: "تقنيات التعليم" },
  logistics: { en: "Logistics & Mobility", ar: "اللوجستيات والتنقل" },
  ecommerce: { en: "E-commerce & Retail", ar: "التجارة الإلكترونية والتجزئة" },
  agritech: { en: "Agritech & Food", ar: "التقنية الزراعية والغذاء" },
  cleantech: { en: "Energy & Cleantech", ar: "الطاقة والتقنية النظيفة" },
  software: { en: "Software & AI", ar: "البرمجيات والذكاء الاصطناعي" },
  media: { en: "Media & Creative", ar: "الإعلام والصناعات الإبداعية" },
  services: { en: "Services", ar: "الخدمات" },
};

export const CITIES: Record<string, Bilingual> = {
  baghdad: { en: "Baghdad", ar: "بغداد" },
  erbil: { en: "Erbil", ar: "أربيل" },
  basra: { en: "Basra", ar: "البصرة" },
  sulaymaniyah: { en: "Sulaymaniyah", ar: "السليمانية" },
  mosul: { en: "Mosul", ar: "الموصل" },
  najaf: { en: "Najaf", ar: "النجف" },
  karbala: { en: "Karbala", ar: "كربلاء" },
  duhok: { en: "Duhok", ar: "دهوك" },
  kirkuk: { en: "Kirkuk", ar: "كركوك" },
  online: { en: "Online", ar: "عبر الإنترنت" },
};

/** Kind of round a fundraising startup is raising (shown only to vetted investors and the team). */
export const RAISE_ROUNDS: Record<string, Bilingual> = {
  pre_seed: { en: "Pre-seed", ar: "ما قبل البذرة" },
  seed: { en: "Seed", ar: "بذرة" },
  series_a: { en: "Series A", ar: "الجولة أ" },
  bridge: { en: "Bridge", ar: "تمويل مرحلي" },
  grant: { en: "Grant / non-dilutive", ar: "منحة / دون تنازل عن حصص" },
};

export const RAISE_INSTRUMENTS: Record<string, Bilingual> = {
  equity: { en: "Equity", ar: "حصص ملكية" },
  safe: { en: "SAFE", ar: "اتفاقية SAFE" },
  convertible: { en: "Convertible note", ar: "سند قابل للتحويل" },
  grant: { en: "Grant", ar: "منحة" },
  revenue_based: { en: "Revenue-based", ar: "تمويل مرتبط بالإيرادات" },
};

export const STAGES: Record<string, Bilingual> = {
  idea: { en: "Idea", ar: "فكرة" },
  mvp: { en: "MVP", ar: "منتج أولي" },
  early: { en: "Early revenue", ar: "إيرادات أولية" },
  growth: { en: "Growth", ar: "نمو" },
  scale: { en: "Scale", ar: "توسّع" },
};

export const TEAM_SIZES: Record<string, Bilingual> = {
  "1-5": { en: "1–5", ar: "١–٥" },
  "6-20": { en: "6–20", ar: "٦–٢٠" },
  "21-50": { en: "21–50", ar: "٢١–٥٠" },
  "50+": { en: "50+", ar: "+٥٠" },
};

export const BUSINESS_MODELS: Record<string, Bilingual> = {
  b2b: { en: "B2B", ar: "بين الشركات" },
  b2c: { en: "B2C", ar: "للمستهلك" },
  marketplace: { en: "Marketplace", ar: "سوق إلكتروني" },
  saas: { en: "SaaS", ar: "برمجيات كخدمة" },
  hardware: { en: "Hardware", ar: "أجهزة" },
};

export const OPPORTUNITY_CATEGORIES: Record<string, Bilingual> = {
  job: { en: "Startup Jobs", ar: "وظائف الشركات الناشئة" },
  grant: { en: "Grants", ar: "منح" },
  accelerator: { en: "Accelerators", ar: "مسرّعات أعمال" },
  competition: { en: "Competitions", ar: "مسابقات" },
  tender: { en: "Tenders", ar: "مناقصات" },
  call: { en: "Calls for Applications", ar: "دعوات للتقديم" },
};

export const EVENT_TYPES: Record<string, Bilingual> = {
  meetup: { en: "Meetup", ar: "لقاء" },
  workshop: { en: "Workshop", ar: "ورشة عمل" },
  conference: { en: "Conference", ar: "مؤتمر" },
  talk: { en: "Talk", ar: "محاضرة" },
};

export const EVENT_FORMATS: Record<string, Bilingual> = {
  in_person: { en: "In person", ar: "حضوري" },
  online: { en: "Online", ar: "عبر الإنترنت" },
  hybrid: { en: "Hybrid", ar: "مدمج" },
};

export const INQUIRY_KINDS: Record<string, Bilingual> = {
  sponsorship: { en: "Sponsorship", ar: "رعاية" },
  talent: { en: "Talent", ar: "استقطاب المواهب" },
  challenge: { en: "Innovation Challenge", ar: "تحدي ابتكار" },
  ecosystem: { en: "Ecosystem Support", ar: "دعم المنظومة" },
};

export const PARTNER_KINDS: Record<string, Bilingual> = {
  corporate: { en: "Company", ar: "شركة" },
  institution: { en: "Institution", ar: "مؤسسة" },
  university: { en: "University", ar: "جامعة" },
  government: { en: "Government", ar: "جهة حكومية" },
  ngo: { en: "NGO / development partner", ar: "منظمة غير حكومية / شريك تنموي" },
  investor: { en: "Investor network", ar: "شبكة مستثمرين" },
};

export const ROLES: Record<string, Bilingual> = {
  member: { en: "Member", ar: "عضو" },
  founder: { en: "Founder", ar: "مؤسس" },
  investor: { en: "Investor", ar: "مستثمر" },
  partner: { en: "Corporate Partner", ar: "شريك مؤسسي" },
  mentor: { en: "Mentor", ar: "مرشد" },
  organization: { en: "Organization / NGO", ar: "منظمة" },
  organizer: { en: "Event Organizer", ar: "منظم فعاليات" },
  editor: { en: "Content Editor", ar: "محرر محتوى" },
  admin: { en: "Administrator", ar: "مسؤول" },
};

/** Roles a user can pick for themselves; the rest are assigned by an admin. */
export const SELF_SERVICE_ROLES = ["member", "founder"] as const;

export function label(map: Record<string, Bilingual>, key: string | null | undefined, lang: "en" | "ar") {
  if (!key) return "";
  return map[key]?.[lang] ?? key;
}

export const CONTACT_TOPICS: Record<string, Bilingual> = {
  general: { en: "General question", ar: "سؤال عام" },
  support: { en: "Help with my account", ar: "مساعدة في حسابي" },
  press: { en: "Press and media", ar: "الصحافة والإعلام" },
  data: { en: "My data (export, correction, deletion)", ar: "بياناتي (تصدير أو تصحيح أو حذف)" },
  correction: { en: "Correct a listing", ar: "تصحيح بيانات منشورة" },
};

export const INVESTOR_KINDS: Record<string, Bilingual> = {
  angel: { en: "Angel / Syndicate", ar: "مستثمر ملاك / تكتل" },
  vc: { en: "Venture Capital", ar: "رأس مال جريء" },
  dfi: { en: "Development Finance / Grant", ar: "تمويل تنموي / منح" },
  corporate_vc: { en: "Corporate Venture", ar: "ذراع استثماري مؤسسي" },
  family_office: { en: "Family Office", ar: "مكتب عائلي" },
};

export const MENTOR_EXPERTISE: Record<string, Bilingual> = {
  legal: { en: "Legal & Compliance", ar: "الشؤون القانونية والامتثال" },
  finance: { en: "Finance & Unit Economics", ar: "المالية واقتصاديات الوحدة" },
  tech: { en: "Product & Engineering", ar: "المنتج والهندسة البرمجية" },
  operations: { en: "Operations & Scaling", ar: "العمليات والتوسع" },
};

export const COHORT_APP_STATUSES: Record<string, Bilingual> = {
  applied: { en: "Applied", ar: "تم التقديم" },
  shortlisted: { en: "Shortlisted", ar: "القائمة المختصرة" },
  interview: { en: "Interview", ar: "مقابلة" },
  accepted: { en: "Accepted", ar: "مقبول" },
  declined: { en: "Declined", ar: "معتذر عنه" },
};
