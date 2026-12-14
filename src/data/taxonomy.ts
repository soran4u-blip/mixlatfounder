export type BilingualLabel = { en: string; ar: string };

export const SECTORS: Record<string, BilingualLabel> = {
  fintech: { en: "Fintech", ar: "التقنية المالية" },
  healthtech: { en: "Healthtech", ar: "التقنية الصحية" },
  edtech: { en: "Edtech", ar: "تقنيات التعليم" },
  logistics: { en: "Logistics & Mobility", ar: "اللوجستيات والتنقل" },
  ecommerce: { en: "E-commerce & Retail", ar: "التجارة الإلكترونية والتجزئة" },
  agritech: { en: "Agritech & Food", ar: "التقنية الزراعية والغذاء" },
  cleantech: { en: "Energy & Cleantech", ar: "الطاقة والتقنية النظيفة" },
  software: { en: "Software & AI", ar: "البرمجيات والذكاء الاصطناعي" },
  media: { en: "Media & Creative", ar: "الإعلام والصناعات الإبداعية" },
};

export const CITIES: Record<string, BilingualLabel> = {
  baghdad: { en: "Baghdad", ar: "بغداد" },
  erbil: { en: "Erbil", ar: "أربيل" },
  basra: { en: "Basra", ar: "البصرة" },
  sulaymaniyah: { en: "Sulaymaniyah", ar: "السليمانية" },
  mosul: { en: "Mosul", ar: "الموصل" },
  najaf: { en: "Najaf", ar: "النجف" },
  karbala: { en: "Karbala", ar: "كربلاء" },
  online: { en: "Online", ar: "عبر الإنترنت" },
};

export const STAGES: Record<string, BilingualLabel> = {
  idea: { en: "Idea", ar: "فكرة" },
  mvp: { en: "MVP", ar: "منتج أولي" },
  early: { en: "Early revenue", ar: "إيرادات أولية" },
  growth: { en: "Growth", ar: "نمو" },
  scale: { en: "Scale", ar: "توسّع" },
  any: { en: "All stages", ar: "جميع المراحل" },
};

export const TEAM_SIZES: Record<string, BilingualLabel> = {
  "1-5": { en: "1–5", ar: "١–٥" },
  "6-20": { en: "6–20", ar: "٦–٢٠" },
  "21-50": { en: "21–50", ar: "٢١–٥٠" },
  "50+": { en: "50+", ar: "+٥٠" },
};

export const BUSINESS_MODELS: Record<string, BilingualLabel> = {
  b2b: { en: "B2B", ar: "بين الشركات" },
  b2c: { en: "B2C", ar: "للمستهلك" },
  marketplace: { en: "Marketplace", ar: "سوق إلكتروني" },
  saas: { en: "SaaS", ar: "برمجيات كخدمة" },
  hardware: { en: "Hardware", ar: "أجهزة" },
};

export const RAISE_ROUNDS: Record<string, BilingualLabel> = {
  pre_seed: { en: "Pre-seed", ar: "ما قبل البذرة" },
  seed: { en: "Seed", ar: "بذرة" },
  series_a: { en: "Series A", ar: "الجولة أ" },
  bridge: { en: "Bridge", ar: "تمويل مرحلي" },
  grant: { en: "Grant / non-dilutive", ar: "منحة / دون تنازل عن حصص" },
};

export const RAISE_INSTRUMENTS: Record<string, BilingualLabel> = {
  equity: { en: "Equity", ar: "حصص ملكية" },
  safe: { en: "SAFE", ar: "اتفاقية SAFE" },
  convertible: { en: "Convertible note", ar: "سند قابل للتحويل" },
  grant: { en: "Grant", ar: "منحة" },
  revenue_based: { en: "Revenue-based", ar: "تمويل مرتبط بالإيرادات" },
};

export const OPPORTUNITY_CATEGORIES: Record<string, BilingualLabel> = {
  job: { en: "Startup Jobs", ar: "وظائف الشركات الناشئة" },
  grant: { en: "Grants", ar: "منح" },
  accelerator: { en: "Accelerators", ar: "مسرّعات أعمال" },
  competition: { en: "Competitions", ar: "مسابقات" },
  tender: { en: "Tenders", ar: "مناقصات" },
  call: { en: "Calls", ar: "دعوات للتقديم" },
};

export const EVENT_TYPES: Record<string, BilingualLabel> = {
  meetup: { en: "Meetup", ar: "لقاء" },
  workshop: { en: "Workshop", ar: "ورشة عمل" },
  conference: { en: "Conference", ar: "مؤتمر" },
  talk: { en: "Talk", ar: "محاضرة" },
};

export const EVENT_FORMATS: Record<string, BilingualLabel> = {
  in_person: { en: "In person", ar: "حضوري" },
  online: { en: "Online", ar: "عبر الإنترنت" },
  hybrid: { en: "Hybrid", ar: "مدمج" },
};

export const INQUIRY_KINDS: Record<string, BilingualLabel> = {
  sponsorship: { en: "Sponsorship", ar: "رعاية" },
  talent: { en: "Talent", ar: "استقطاب المواهب" },
  challenge: { en: "Innovation Challenge", ar: "تحدي ابتكار" },
  ecosystem: { en: "Ecosystem Support", ar: "دعم المنظومة" },
};

export const PARTNER_KINDS: Record<string, BilingualLabel> = {
  corporate: { en: "Company", ar: "شركة" },
  institution: { en: "Institution", ar: "مؤسسة" },
  university: { en: "University", ar: "جامعة" },
  ngo: { en: "NGO / Development", ar: "منظمة / شريك تنموي" },
  investor: { en: "Investor Network", ar: "شبكة مستثمرين" },
};

export const MENTOR_EXPERTISE: Record<string, BilingualLabel> = {
  finance: { en: "Finance & Unit Economics", ar: "المالية واقتصاديات الوحدة" },
  legal: { en: "Legal & Compliance", ar: "القانون والامتثال" },
  tech: { en: "Engineering & AI", ar: "الهندسة والذكاء الاصطناعي" },
  growth: { en: "Growth & Go-To-Market", ar: "النمو ودخول السوق" },
  operations: { en: "Operations & Logistics", ar: "العمليات واللوجستيات" },
};

export const MEDIA_KINDS: Record<string, BilingualLabel> = {
  show: { en: "The Mixlat Show", ar: "برنامج ميكسلات شو" },
  report: { en: "Ecosystem Report", ar: "تقرير المنظومة" },
  toolkit: { en: "Founder Toolkit", ar: "دليل المؤسس" },
};

export function txLabel(
  map: Record<string, BilingualLabel>,
  key: string | null | undefined,
  lang: "en" | "ar"
): string {
  if (!key) return "";
  return map[key]?.[lang] ?? key;
}
