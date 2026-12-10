import "server-only";
import { db } from "./db";
import type { Locale } from "./i18n";

export type Doc = { title: string; draft: string; sections: [string, string][] };

export const DOCS: Record<string, Record<Locale, Doc>> = {
  privacy: {
    en: {
      title: "Privacy notice",
      draft: "Draft for legal review — not final. Iraq's Personal Data Protection Law is still in draft; this notice follows its likely requirements and international practice.",
      sections: [
        ["What we collect", "Your name, email, optional phone and city, the startups you add, events you register for, and messages you send through introduction requests."],
        ["Why", "To run your account, list startups, issue event tickets, and connect founders with partners — only with your consent where required."],
        ["Who sees it", "Your profile visibility is your choice (public, members only, or private). Contact details are shared with a founder only after they accept an introduction."],
        ["Your rights", "You can download all your data or delete your account at any time from your account page."],
        ["Where it is stored", "On servers chosen to meet Iraqi CMC hosting rules. We keep audit logs of administrative actions."],
      ],
    },
    ar: {
      title: "إشعار الخصوصية",
      draft: "مسودة بانتظار المراجعة القانونية — ليست نهائية. قانون حماية البيانات الشخصية في العراق ما زال مسودة؛ يتبع هذا الإشعار متطلباته المتوقعة والممارسات الدولية.",
      sections: [
        ["ما الذي نجمعه", "اسمك وبريدك الإلكتروني، ورقم هاتفك ومدينتك اختياريًا، والشركات التي تضيفها، والفعاليات التي تسجّل فيها، ورسائل طلبات التعارف."],
        ["لماذا", "لتشغيل حسابك وإدراج الشركات وإصدار تذاكر الفعاليات وربط المؤسسين بالشركاء — وبموافقتك حيثما يلزم."],
        ["من يراها", "أنت تختار ظهور ملفك (عام، للأعضاء فقط، أو خاص). لا تُشارك بيانات التواصل مع المؤسس إلا بعد قبوله طلب التعارف."],
        ["حقوقك", "يمكنك تنزيل جميع بياناتك أو حذف حسابك في أي وقت من صفحة حسابك."],
        ["مكان التخزين", "على خوادم مختارة وفق متطلبات هيئة الإعلام والاتصالات للاستضافة. نحتفظ بسجل تدقيق للإجراءات الإدارية."],
      ],
    },
  },
  terms: {
    en: {
      title: "Terms of use",
      draft: "Draft for legal review — not final.",
      sections: [
        ["Accounts", "Give accurate information. One person per account. Keep your password private."],
        ["Listings", "Startup information is self-reported unless marked Verified. Verified means Mixlat checked registration or affiliation evidence; it is not an endorsement or investment advice."],
        ["Opportunities", "Submitted opportunities are reviewed before publishing. Mixlat is not responsible for third-party programmes."],
        ["Conduct", "No spam, scraping, harassment or misleading content. We may remove content or suspend accounts that break these terms."],
      ],
    },
    ar: {
      title: "شروط الاستخدام",
      draft: "مسودة بانتظار المراجعة القانونية — ليست نهائية.",
      sections: [
        ["الحسابات", "قدّم معلومات صحيحة. حساب واحد لكل شخص. حافظ على سرية كلمة المرور."],
        ["الإدراجات", "معلومات الشركات مُصرّح بها ذاتيًا ما لم تحمل علامة «موثّقة». التوثيق يعني أن ميكسلات تحققت من التسجيل أو الانتساب، وليس تزكية أو نصيحة استثمارية."],
        ["الفرص", "تُراجع الفرص المرسلة قبل نشرها. ميكسلات غير مسؤولة عن برامج الجهات الأخرى."],
        ["السلوك", "يُمنع الإزعاج وجمع البيانات آليًا والتحرش والمحتوى المضلل. يحق لنا إزالة المحتوى أو إيقاف الحسابات المخالفة."],
      ],
    },
  },
};

export const EDITABLE_PAGES = Object.keys(DOCS);

/** Editable text format: "## Heading" lines start sections; blank lines separate paragraphs. */
export function docToText(d: Doc) {
  return d.sections.map(([h, p]) => `## ${h}\n\n${p}`).join("\n\n");
}

export function textToSections(text: string): [string, string[]][] {
  const out: [string, string[]][] = [];
  for (const block of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const b = block.trim();
    if (!b) continue;
    if (b.startsWith("## ")) {
      const [head, ...rest] = b.split("\n");
      out.push([head.slice(3).trim(), rest.length ? [rest.join("\n").trim()] : []]);
    } else if (out.length) out[out.length - 1][1].push(b);
    else out.push(["", [b]]);
  }
  return out;
}

export type PageRow = { slug: string; title_en: string; title_ar: string | null; body_en: string; body_ar: string | null; is_draft: number; updated_at: string };

export function getPageRow(slug: string) {
  return db().prepare("SELECT * FROM pages WHERE slug = ?").get(slug) as PageRow | undefined;
}

/** Content to render: the edited version if an editor saved one, otherwise the built-in default. */
export function pageContent(slug: string, lang: Locale) {
  const def = DOCS[slug]?.[lang];
  if (!def) return undefined;
  const row = getPageRow(slug);
  if (!row) return { title: def.title, draftNote: def.draft, sections: def.sections.map(([h, p]) => [h, [p]] as [string, string[]]) };
  const title = (lang === "ar" ? row.title_ar : null) ?? row.title_en;
  const body = (lang === "ar" ? row.body_ar : null) ?? row.body_en;
  return { title, draftNote: row.is_draft ? def.draft : null, sections: textToSections(body) };
}
