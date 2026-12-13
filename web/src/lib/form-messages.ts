import type { Locale } from "./i18n";

const MESSAGES: Record<string, { en: string; ar: string }> = {
  missing: { en: "Please fill in all required fields.", ar: "يرجى تعبئة جميع الحقول المطلوبة." },
  invalid: { en: "Email or password is incorrect.", ar: "البريد الإلكتروني أو كلمة المرور غير صحيحة." },
  email: { en: "Please enter a valid email address.", ar: "يرجى إدخال بريد إلكتروني صحيح." },
  url: { en: "Please enter a valid link starting with https://", ar: "يرجى إدخال رابط صحيح يبدأ بـ https://" },
  rate: { en: "Too many attempts. Please wait a few minutes and try again.", ar: "محاولات كثيرة. يرجى الانتظار بضع دقائق ثم المحاولة مجددًا." },
  spam: { en: "Your submission could not be accepted.", ar: "تعذّر قبول طلبك." },
  weak: { en: "Use at least 10 characters for your password.", ar: "استخدم ١٠ أحرف على الأقل لكلمة المرور." },
  consent: { en: "You need to accept the terms to continue.", ar: "يجب الموافقة على الشروط للمتابعة." },
  exists: { en: "An account with this email already exists.", ar: "يوجد حساب مسجّل بهذا البريد الإلكتروني." },
  full: { en: "Sorry, this event is full.", ar: "عذرًا، اكتمل عدد المقاعد في هذه الفعالية." },
  already: { en: "This email is already registered for this event.", ar: "هذا البريد مسجّل مسبقًا في هذه الفعالية." },
  deadline: { en: "The deadline must be a future date.", ar: "يجب أن يكون الموعد النهائي تاريخًا لاحقًا." },
  dates: { en: "The end time must be after the start time.", ar: "يجب أن يكون وقت الانتهاء بعد وقت البدء." },
  forbidden: { en: "You can only edit startups you own.", ar: "يمكنك تعديل الشركات التي تملكها فقط." },
  confirm: { en: "Confirmation text did not match.", ar: "نص التأكيد غير مطابق." },
  admin_delete: { en: "Administrator accounts must be removed by another administrator.", ar: "يجب أن يحذف حسابَ المسؤول مسؤولٌ آخر." },
  unverified: { en: "Confirm your email address first. We sent you a link — you can send a new one from your account page.", ar: "أكّد بريدك الإلكتروني أولًا. أرسلنا لك رابطًا، ويمكنك طلب رابط جديد من صفحة حسابك." },
  link: { en: "This link is invalid, already used or expired.", ar: "هذا الرابط غير صالح أو مستخدم أو منتهي الصلاحية." },
  applied: { en: "You have already applied with this email.", ar: "لقد قدّمت مسبقًا بهذا البريد الإلكتروني." },
  deck_type: { en: "Please upload a PDF file.", ar: "يرجى رفع ملف بصيغة PDF." },
  deck_size: { en: "The file is larger than 10 MB.", ar: "حجم الملف أكبر من ١٠ ميغابايت." },
  deck_unsafe: { en: "This PDF contains scripts or embedded files and was not accepted. Export it again as a plain PDF.", ar: "يحتوي ملف PDF على نصوص برمجية أو ملفات مضمّنة ولم يُقبل. صدّره مجددًا كملف PDF عادي." },
  image_type: { en: "That file isn't a supported image. Use PNG, JPG or WebP.", ar: "هذا الملف ليس صورة مدعومة. استخدم PNG أو JPG أو WebP." },
  image_size: { en: "The image is larger than 5 MB.", ar: "حجم الصورة أكبر من ٥ ميغابايت." },
  image_dims: { en: "The image is too small. Use at least 32 × 32 pixels.", ar: "الصورة صغيرة جدًا. استخدم ٣٢ × ٣٢ بكسل على الأقل." },
  image_missing: { en: "Choose an image first.", ar: "اختر صورة أولًا." },
  logo_consent: { en: "Record written consent before publishing this partner.", ar: "سجّل الموافقة الخطية قبل نشر هذا الشريك." },
  mentor_state: { en: "This request is already finished or withdrawn, so its status can no longer change.", ar: "هذا الطلب منتهٍ أو مسحوب، لذلك لا يمكن تغيير حالته." },
  mentor_cap: { en: "You already have 2 open mentorship requests. You can ask again once one of them is closed.", ar: "لديك طلبا إرشاد مفتوحان بالفعل. يمكنك طلب جلسة جديدة بعد إغلاق أحدهما." },
  mentor_dup: { en: "You already have an open request with this mentor.", ar: "لديك طلب مفتوح مع هذا المرشد بالفعل." },
  cohort_dup: { en: "You have already applied to this cohort.", ar: "لقد قدّمت بالفعل على هذه الدفعة." },
  cohort_closed: { en: "Applications for this cohort are closed.", ar: "باب التقديم لهذه الدفعة مغلق." },
  deck_missing: { en: "Upload a pitch deck first before creating share links.", ar: "ارفع العرض التقديمي أولًا قبل إنشاء روابط المشاركة." },
  deck_req_dup: { en: "You already have a pending request for this pitch deck.", ar: "لديك طلب قيد الانتظار لهذا العرض التقديمي بالفعل." },
  investor_exists: { en: "Your investor profile is already registered or under review.", ar: "ملف المستثمر الخاص بك مسجّل أو قيد المراجعة بالفعل." },
  disabled: { en: "This account is suspended. Contact the Mixlat team if you think this is a mistake.", ar: "هذا الحساب موقوف. تواصل مع فريق ميكسلات إن كنت ترى أن ذلك خطأ." },
  self_disable: { en: "You cannot suspend your own account.", ar: "لا يمكنك إيقاف حسابك أنت." },
  admin_disable: { en: "Remove the administrator role before suspending this account.", ar: "أزل دور المسؤول قبل إيقاف هذا الحساب." },
  self: { en: "You cannot remove your own admin role.", ar: "لا يمكنك إزالة دور المسؤول عن نفسك." },
};

export function formMessage(code: string | string[] | undefined, lang: Locale): string | null {
  if (!code || Array.isArray(code)) return null;
  return MESSAGES[code]?.[lang] ?? MESSAGES.missing[lang];
}

export const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
