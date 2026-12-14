import "server-only";
import { db, nowIso } from "./db";
import { SITE_URL } from "./site";
import { statusLabel, type Locale } from "./i18n";

/**
 * Outgoing email (plan §7: Resend/Postmark for email). With RESEND_API_KEY and MAIL_FROM set, mail goes out
 * through Resend; without them it is only recorded in the outbox (Admin → Email outbox) so flows can be tested.
 * Sending never throws: a failed email must not break the action that triggered it.
 */
export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail(to: string, mail: { subject: string; body: string }, kind: string) {
  const live = mailConfigured();
  const row = db()
    .prepare("INSERT INTO outbox (to_email, subject, body, kind, status, channel, created_at) VALUES (?, ?, ?, ?, ?, 'email', ?)")
    .run(to, mail.subject, live ? null : mail.body, kind, live ? "queued" : "logged", nowIso());
  if (!live) return;
  const id = Number(row.lastInsertRowid);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject: mail.subject, text: mail.body }),
      signal: AbortSignal.timeout(10_000),
    });
    db().prepare("UPDATE outbox SET status = ?, error = ? WHERE id = ?")
      .run(res.ok ? "sent" : "failed", res.ok ? null : `HTTP ${res.status}`, id);
  } catch (e) {
    db().prepare("UPDATE outbox SET status = 'failed', error = ? WHERE id = ?").run(String((e as Error).message).slice(0, 200), id);
  }
}


export const whatsappWebhookConfigured = () => !!process.env.WHATSAPP_WEBHOOK_URL;

/** Optional WhatsApp / webhook notification bridge. Always logs in outbox with channel = 'whatsapp'. */
export async function sendWebhookNotification(recipient: string, subject: string, body: string, kind: string) {
  const hook = process.env.WHATSAPP_WEBHOOK_URL;
  const row = db()
    .prepare("INSERT INTO outbox (to_email, subject, body, kind, status, channel, created_at) VALUES (?, ?, ?, ?, ?, 'whatsapp', ?)")
    .run(recipient, subject, hook ? null : body, kind, hook ? "queued" : "logged", nowIso());
  if (!hook) return;
  const id = Number(row.lastInsertRowid);
  try {
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: recipient, subject, message: body, kind }),
      signal: AbortSignal.timeout(8_000),
    });
    db().prepare("UPDATE outbox SET status = ?, error = ? WHERE id = ?")
      .run(res.ok ? "sent" : "failed", res.ok ? null : `HTTP ${res.status}`, id);
  } catch (e) {
    db().prepare("UPDATE outbox SET status = 'failed', error = ? WHERE id = ?").run(String((e as Error).message).slice(0, 200), id);
  }
}

const url = (path: string) => `${SITE_URL}${path}`;
const sign = { en: "\n\n— The Mixlat team\nIdeas Meet Opportunity.", ar: "\n\n— فريق ميكسلات\nحيث تلتقي الأفكار بالفرص." };

/** Plain-text bilingual templates. Each returns the message in the recipient's language. */
export const templates = {
  ticket: (lang: Locale, e: { title: string; when: string; venue: string; code: string; slug: string }) =>
    lang === "ar"
      ? { subject: `تذكرتك: ${e.title}`, body: `أنت مسجّل في «${e.title}».\n\nالموعد: ${e.when}\nالمكان: ${e.venue}\nرمز التذكرة: ${e.code}\n\nاعرض رمز QR عند الدخول:\n${url(`/ar/tickets/${e.code}`)}\n\nأضفها إلى تقويمك:\n${url(`/api/v1/events/${e.slug}/calendar.ics?lang=ar`)}${sign.ar}` }
      : { subject: `Your ticket: ${e.title}`, body: `You're registered for "${e.title}".\n\nWhen: ${e.when}\nWhere: ${e.venue}\nTicket code: ${e.code}\n\nShow the QR code at the door:\n${url(`/en/tickets/${e.code}`)}\n\nAdd it to your calendar:\n${url(`/api/v1/events/${e.slug}/calendar.ics?lang=en`)}${sign.en}` },
  reminder: (lang: Locale, e: { title: string; when: string; venue: string; code: string }) =>
    lang === "ar"
      ? { subject: `تذكير: ${e.title}`, body: `نذكّرك بفعالية «${e.title}».\n\nالموعد: ${e.when}\nالمكان: ${e.venue}\n\nتذكرتك:\n${url(`/ar/tickets/${e.code}`)}${sign.ar}` }
      : { subject: `Reminder: ${e.title}`, body: `A reminder about "${e.title}".\n\nWhen: ${e.when}\nWhere: ${e.venue}\n\nYour ticket:\n${url(`/en/tickets/${e.code}`)}${sign.en}` },
  reset: (lang: Locale, link: string) =>
    lang === "ar"
      ? { subject: "إعادة تعيين كلمة المرور في ميكسلات", body: `طلبت إعادة تعيين كلمة المرور. الرابط صالح لمدة ساعة ولمرة واحدة:\n${url(link)}\n\nإذا لم تطلب ذلك فتجاهل هذه الرسالة؛ كلمة مرورك لم تتغير.${sign.ar}` }
      : { subject: "Reset your Mixlat password", body: `You asked to reset your password. This link works once and expires in 1 hour:\n${url(link)}\n\nIf you didn't ask for this, ignore this email — your password has not changed.${sign.en}` },
  magic: (lang: Locale, link: string) =>
    lang === "ar"
      ? { subject: "رابط تسجيل الدخول إلى ميكسلات", body: `استخدم هذا الرابط لتسجيل الدخول. صالح لمدة ١٥ دقيقة ولمرة واحدة:\n${url(link)}\n\nإذا لم تطلب ذلك فتجاهل هذه الرسالة.${sign.ar}` }
      : { subject: "Your Mixlat sign-in link", body: `Use this link to sign in. It works once and expires in 15 minutes:\n${url(link)}\n\nIf you didn't ask for this, ignore this email.${sign.en}` },
  partnerIntro: (lang: Locale, s: { org: string; startup: string; note: string | null }) =>
    lang === "ar"
      ? { subject: `فرصة تعارف: ${s.org} و${s.startup}`, body: `يقترح فريق ميكسلات تعريف ${s.startup} بـ ${s.org}.${s.note ? `\n\n${s.note}` : ""}\n\nلن نشارك بياناتك إلا إذا وافقت. راجع الطلب:\n${url("/ar/account")}${sign.ar}` }
      : { subject: `Introduction opportunity: ${s.org} and ${s.startup}`, body: `The Mixlat team suggests introducing ${s.startup} to ${s.org}.${s.note ? `\n\n${s.note}` : ""}\n\nWe share your details only if you accept. Review it here:\n${url("/en/account")}${sign.en}` },
  partnerIntroAccepted: (lang: Locale, s: { other: string; contact: string }) =>
    lang === "ar"
      ? { subject: `تم التعارف مع ${s.other}`, body: `وافق الطرفان على التعارف. بيانات التواصل:\n${s.contact}\n\nنتمنى لكم تعاونًا مثمرًا.${sign.ar}` }
      : { subject: `You're introduced: ${s.other}`, body: `Both sides agreed to the introduction. Contact details:\n${s.contact}\n\nWe hope it leads somewhere good.${sign.en}` },
  founderVerified: (lang: Locale, s: { verified: boolean; note: string | null }) =>
    lang === "ar"
      ? { subject: s.verified ? "تم توثيقك كمؤسس على ميكسلات" : "طلب توثيق المؤسس", body: `${s.verified ? "تظهر الآن شارة «مؤسس موثّق» في ملفك." : "لم نتمكن من توثيقك كمؤسس حاليًا. يمكنك إرسال دليل جديد من صفحة حسابك."}${s.note ? `\n\nملاحظة الفريق: ${s.note}` : ""}\n${url("/ar/account")}${sign.ar}` }
      : { subject: s.verified ? "You're a verified founder on Mixlat" : "Your founder verification request", body: `${s.verified ? "Your profile now shows the Verified founder badge." : "We couldn't verify you as a founder yet. You can send new evidence from your account page."}${s.note ? `\n\nNote from the team: ${s.note}` : ""}\n${url("/en/account")}${sign.en}` },
  eventReviewed: (lang: Locale, s: { title: string; approved: boolean; note: string | null; slug: string }) =>
    lang === "ar"
      ? { subject: s.approved ? `نُشرت فعاليتك: ${s.title}` : `لم تُنشر فعاليتك: ${s.title}`, body: `${s.approved ? `فعاليتك منشورة الآن:\n${url(`/ar/events/${s.slug}`)}` : "راجع فريق ميكسلات فعاليتك ولم ينشرها."}${s.note ? `\n\nملاحظة الفريق: ${s.note}` : ""}${sign.ar}` }
      : { subject: s.approved ? `Your event is live: ${s.title}` : `Your event was not published: ${s.title}`, body: `${s.approved ? `Your event is now published:\n${url(`/en/events/${s.slug}`)}` : "The Mixlat team reviewed your event and did not publish it."}${s.note ? `\n\nNote from the team: ${s.note}` : ""}${sign.en}` },
  verifyEmail: (lang: Locale, link: string) =>
    lang === "ar"
      ? { subject: "أكّد بريدك الإلكتروني في ميكسلات", body: `مرحبًا بك في ميكسلات. اضغط الرابط لتأكيد أن هذا البريد لك:\n${url(link)}\n\nينتهي الرابط خلال ٢٤ ساعة. إذا لم تنشئ حسابًا، تجاهل هذه الرسالة.${sign.ar}` }
      : { subject: "Confirm your email for Mixlat", body: `Welcome to Mixlat. Open this link to confirm this email address is yours:\n${url(link)}\n\nThe link expires in 24 hours. If you didn't create an account, ignore this email.${sign.en}` },
  passwordChanged: (lang: Locale) =>
    lang === "ar"
      ? { subject: "تم تغيير كلمة مرورك في ميكسلات", body: `تم تغيير كلمة مرور حسابك وتسجيل خروجك من جميع الأجهزة.\n\nإذا لم تقم بذلك، تواصل معنا فورًا:\n${url("/ar/about?topic=support#contact")}${sign.ar}` }
      : { subject: "Your Mixlat password was changed", body: `Your account password was just changed and you were signed out on all devices.\n\nIf this wasn't you, contact us right away:\n${url("/en/about?topic=support#contact")}${sign.en}` },
  introNew: (lang: Locale, s: { startup: string; requester: string }) =>
    lang === "ar"
      ? { subject: `طلب تعارف جديد لـ ${s.startup}`, body: `طلب ${s.requester} التعارف مع ${s.startup}. لن تُشارك بيانات التواصل إلا إذا قبلت.\n\nراجع الطلب:\n${url("/ar/account")}${sign.ar}` }
      : { subject: `New introduction request for ${s.startup}`, body: `${s.requester} asked to be introduced to ${s.startup}. Your contact details are shared only if you accept.\n\nReview the request:\n${url("/en/account")}${sign.en}` },
  introDecided: (lang: Locale, s: { startup: string; accepted: boolean; contact?: string }) =>
    s.accepted
      ? lang === "ar"
        ? { subject: `قبل ${s.startup} طلب التعارف`, body: `وافق ${s.startup} على التعارف. يمكنك التواصل عبر:\n${s.contact}${sign.ar}` }
        : { subject: `${s.startup} accepted your introduction`, body: `${s.startup} accepted your introduction request. You can reach them at:\n${s.contact}${sign.en}` }
      : lang === "ar"
        ? { subject: `بخصوص طلب التعارف مع ${s.startup}`, body: `اعتذر ${s.startup} عن قبول طلب التعارف في الوقت الحالي.${sign.ar}` }
        : { subject: `About your introduction to ${s.startup}`, body: `${s.startup} has declined the introduction for now.${sign.en}` },
  introContact: (lang: Locale, s: { startup: string; name: string; contact: string; headline?: string | null; profile: string | null }) =>
    lang === "ar"
      ? { subject: `بيانات التواصل مع ${s.name}`, body: `قبلت طلب التعارف من ${s.name} مع ${s.startup}. وقد أرسلنا لهم بيانات تواصلك أيضًا، فيمكن لأي منكما البدء بالتواصل:\n${s.contact}${s.headline ? `\n${s.headline}` : ""}${s.profile ? `\n\nالملف الشخصي: ${url(s.profile)}` : ""}${sign.ar}` }
      : { subject: `Contact details for ${s.name}`, body: `You accepted ${s.name}'s introduction to ${s.startup}. We've sent them your details too, so either of you can write first:\n${s.contact}${s.headline ? `\n${s.headline}` : ""}${s.profile ? `\n\nProfile: ${url(s.profile)}` : ""}${sign.en}` },
  verified: (lang: Locale, s: { startup: string; slug: string; ok: boolean; note?: string | null }) =>
    lang === "ar"
      ? { subject: s.ok ? `تم توثيق ${s.startup}` : `نتيجة توثيق ${s.startup}`, body: `${s.ok ? `حصل ${s.startup} على شارة «موثّق من ميكسلات».` : `لم نتمكن من توثيق ${s.startup} حاليًا.`}${s.note ? `\n\nملاحظة الفريق: ${s.note}` : ""}\n\n${url(`/ar/startups/${s.slug}`)}${sign.ar}` }
      : { subject: s.ok ? `${s.startup} is now Mixlat Verified` : `Verification result for ${s.startup}`, body: `${s.ok ? `${s.startup} now carries the Mixlat Verified badge.` : `We couldn't verify ${s.startup} yet.`}${s.note ? `\n\nNote from the team: ${s.note}` : ""}\n\n${url(`/en/startups/${s.slug}`)}${sign.en}` },
  oppDecided: (lang: Locale, o: { title: string; published: boolean; note?: string | null; id?: number }) =>
    lang === "ar"
      ? { subject: o.published ? `نُشرت فرصتك: ${o.title}` : `بخصوص الفرصة: ${o.title}`, body: `${o.published ? "راجع فريقنا الفرصة ونشرها." : "راجع فريقنا الفرصة ولم يتمكن من نشرها."}${o.note ? `\n\nالسبب: ${o.note}` : ""}\n\n${url(o.published && o.id ? `/ar/opportunities/${o.id}` : "/ar/account#submissions")}${sign.ar}` }
      : { subject: o.published ? `Published: ${o.title}` : `About your opportunity: ${o.title}`, body: `${o.published ? "Our team reviewed and published your opportunity." : "Our team reviewed your opportunity and could not publish it."}${o.note ? `\n\nReason: ${o.note}` : ""}\n\n${url(o.published && o.id ? `/en/opportunities/${o.id}` : "/en/account#submissions")}${sign.en}` },
  application: (lang: Locale, a: { title: string; name: string }) =>
    lang === "ar"
      ? { subject: `طلب جديد على: ${a.title}`, body: `قدّم ${a.name} على «${a.title}». راجع الطلبات من حسابك:\n${url("/ar/account")}${sign.ar}` }
      : { subject: `New application: ${a.title}`, body: `${a.name} applied to "${a.title}". Review applications from your account:\n${url("/en/account")}${sign.en}` },
  mentorshipUpdate: (lang: Locale, m: { mentor: string; status: string; scheduledAt?: string | null; meetingUrl?: string | null; note?: string | null }) =>
    lang === "ar"
      ? {
          subject: `تحديث جلسة الإرشاد مع ${m.mentor}`,
          body: `حالة طلبك الآن: ${statusLabel(m.status, "ar")}${m.scheduledAt ? `\nالموعد المقترح: ${m.scheduledAt}` : ""}${m.meetingUrl ? `\nرابط الجلسة: ${m.meetingUrl}` : ""}${m.note ? `\nملاحظة المرشد: ${m.note}` : ""}\n\n${url("/ar/programs")}${sign.ar}`,
        }
      : {
          subject: `Mentorship update from ${m.mentor}`,
          body: `Your mentorship request status is now: ${statusLabel(m.status, "en")}${m.scheduledAt ? `\nScheduled time: ${m.scheduledAt}` : ""}${m.meetingUrl ? `\nMeeting link: ${m.meetingUrl}` : ""}${m.note ? `\nMentor note: ${m.note}` : ""}\n\n${url("/en/programs")}${sign.en}`,
        },
  deckAccessRequested: (lang: Locale, d: { startup: string; startupId: number; requester: string; note?: string | null }) =>
    lang === "ar"
      ? {
          subject: `طلب اطلاع على العرض التقديمي: ${d.startup}`,
          body: `طلب ${d.requester} الاطلاع على العرض التقديمي لـ ${d.startup}.${d.note ? `\n\nالرسالة: ${d.note}` : ""}\n\nراجع الطلب من مساحة العمل:\n${url(`/ar/account/startups/${d.startupId}#deck`)}${sign.ar}`,
        }
      : {
          subject: `Pitch deck access request for ${d.startup}`,
          body: `${d.requester} requested access to the pitch deck for ${d.startup}.${d.note ? `\n\nNote: ${d.note}` : ""}\n\nReview the request in your founder workspace:\n${url(`/en/account/startups/${d.startupId}#deck`)}${sign.en}`,
        },
  deckAccessApproved: (lang: Locale, d: { startup: string; link: string; expiresAt: string }) =>
    lang === "ar"
      ? {
          subject: `تمت الموافقة على رابط العرض التقديمي: ${d.startup}`,
          body: `شارك مؤسس ${d.startup} رابطًا خاصًا ومؤقتًا للعرض التقديمي (صالح حتى ${d.expiresAt}):\n${url(d.link)}${sign.ar}`,
        }
      : {
          subject: `Pitch deck access granted: ${d.startup}`,
          body: `The founder of ${d.startup} shared a private expiring pitch deck link (valid until ${d.expiresAt}):\n${url(d.link)}${sign.en}`,
        },
  investorVerified: (lang: Locale, v: { org: string; approved: boolean; note?: string | null }) =>
    lang === "ar"
      ? {
          subject: v.approved ? `تم اعتماد ملف المستثمر: ${v.org}` : `تحديث حول طلب ملف المستثمر: ${v.org}`,
          body: `${v.approved ? "أصبح ملفك ظاهرًا الآن في دليل المستثمرين الموثقين ويمكنك فتح مساحة المستثمر." : "لم نتمكن من اعتماد ملف المستثمر حاليًا."}${v.note ? `\n\nملاحظة الفريق: ${v.note}` : ""}\n\n${url("/ar/investors")}${sign.ar}`,
        }
      : {
          subject: v.approved ? `Investor profile verified: ${v.org}` : `Update on your investor profile: ${v.org}`,
          body: `${v.approved ? "Your profile is now live in the Vetted Investor Directory and your Investor Portal is active." : "We could not verify your investor profile yet."}${v.note ? `\n\nTeam note: ${v.note}` : ""}\n\n${url("/en/investors")}${sign.en}`,
        },
  cohortUpdated: (lang: Locale, c: { cohort: string; startup: string; status: string; note?: string | null }) =>
    lang === "ar"
      ? {
          subject: `تحديث طلب الدفعة: ${c.cohort}`,
          body: `تم تحديث حالة طلب «${c.startup}» في ${c.cohort} إلى: ${statusLabel(c.status, "ar")}.${c.note ? `\n\nملاحظة: ${c.note}` : ""}\n\n${url("/ar/programs?tab=cohorts")}${sign.ar}`,
        }
      : {
          subject: `Cohort application update: ${c.cohort}`,
          body: `Your application for "${c.startup}" in ${c.cohort} is now: ${statusLabel(c.status, "en")}.${c.note ? `\n\nNote: ${c.note}` : ""}\n\n${url("/en/programs?tab=cohorts")}${sign.en}`,
        },
  adminReview: (lang: Locale, r: { what: string; link: string }) =>
    lang === "ar"
      ? { subject: `للمراجعة في ميكسلات: ${r.what}`, body: `وصل طلب جديد يحتاج إلى مراجعة فريق ميكسلات:\n${r.what}\n\nافتحه هنا:\n${url(r.link)}${sign.ar}` }
      : { subject: `To review on Mixlat: ${r.what}`, body: `Something new is waiting for the Mixlat team to review:\n${r.what}\n\nOpen it here:\n${url(r.link)}${sign.en}` },
  mentorshipRequested: (lang: Locale, m: { requester: string; topic: string; link: string }) =>
    lang === "ar"
      ? { subject: `طلب إرشاد جديد من ${m.requester}`, body: `طلب ${m.requester} جلسة إرشاد معك.\n\nالموضوع:\n${m.topic}\n\nاقبل الطلب أو اقترح موعدًا من هنا:\n${url(m.link)}${sign.ar}` }
      : { subject: `New mentorship request from ${m.requester}`, body: `${m.requester} asked you for a mentorship session.\n\nTopic:\n${m.topic}\n\nAccept it or suggest a time here:\n${url(m.link)}${sign.en}` },
  teamInvite: (lang: Locale, t: { startup: string; inviter: string; title: string; link: string }) =>
    lang === "ar"
      ? { subject: `دعوة للانضمام إلى فريق ${t.startup}`, body: `دعاك ${t.inviter} للانضمام إلى فريق ${t.startup} على ميكسلات بصفة «${t.title}».\n\nالرابط صالح ٧ أيام ولمرة واحدة:\n${url(t.link)}${sign.ar}` }
      : { subject: `Join the ${t.startup} team on Mixlat`, body: `${t.inviter} invited you to join the ${t.startup} team on Mixlat as "${t.title}".\n\nThis link works once and expires in 7 days:\n${url(t.link)}${sign.en}` },
  applicationReceived: (lang: Locale, a: { title: string; org: string; id: number }) =>
    lang === "ar"
      ? { subject: `استلمنا طلبك: ${a.title}`, body: `أُرسل طلبك على «${a.title}» إلى ${a.org}. ستصلك رسالة عند تغيّر حالته، ويمكنك متابعته من حسابك:\n${url("/ar/account#my-applications")}${sign.ar}` }
      : { subject: `Application sent: ${a.title}`, body: `Your application for "${a.title}" was sent to ${a.org}. We'll email you when its status changes, and you can follow it from your account:\n${url("/en/account#my-applications")}${sign.en}` },
  applicationStatus: (lang: Locale, a: { title: string; org: string; status: string }) =>
    lang === "ar"
      ? { subject: `تحديث طلبك: ${a.title}`, body: `حالة طلبك على «${a.title}» لدى ${a.org} الآن: ${statusLabel(a.status, "ar")}.\n\n${url("/ar/account#my-applications")}${sign.ar}` }
      : { subject: `Update on your application: ${a.title}`, body: `Your application for "${a.title}" at ${a.org} is now: ${statusLabel(a.status, "en")}.\n\n${url("/en/account#my-applications")}${sign.en}` },
  eventCancelled: (lang: Locale, e: { title: string; when: string; note?: string | null }) =>
    lang === "ar"
      ? { subject: `أُلغيت الفعالية: ${e.title}`, body: `نأسف لإبلاغك بأن «${e.title}» (${e.when}) قد أُلغيت، وتذكرتك لم تعد صالحة.${e.note ? `\n\n${e.note}` : ""}\n\nفعاليات أخرى:\n${url("/ar/events")}${sign.ar}` }
      : { subject: `Cancelled: ${e.title}`, body: `We're sorry: "${e.title}" (${e.when}) has been cancelled and your ticket is no longer valid.${e.note ? `\n\n${e.note}` : ""}\n\nOther events:\n${url("/en/events")}${sign.en}` },
  eventChanged: (lang: Locale, e: { title: string; when: string; venue: string; code: string }) =>
    lang === "ar"
      ? { subject: `تغيّرت تفاصيل الفعالية: ${e.title}`, body: `تم تحديث موعد أو مكان «${e.title}».\n\nالموعد: ${e.when}\nالمكان: ${e.venue}\n\nتذكرتك ما زالت صالحة:\n${url(`/ar/tickets/${e.code}`)}${sign.ar}` }
      : { subject: `Event details changed: ${e.title}`, body: `The time or place of "${e.title}" has changed.\n\nWhen: ${e.when}\nWhere: ${e.venue}\n\nYour ticket is still valid:\n${url(`/en/tickets/${e.code}`)}${sign.en}` },
  mentorshipWithdrawn: (lang: Locale, m: { requester: string; topic: string }) =>
    lang === "ar"
      ? { subject: `سُحب طلب إرشاد`, body: `سحب ${m.requester} طلب الإرشاد «${m.topic}». لا حاجة لأي إجراء منك.\n\n${url("/ar/account/mentor")}${sign.ar}` }
      : { subject: `A mentorship request was withdrawn`, body: `${m.requester} withdrew their mentorship request "${m.topic}". Nothing more is needed from you.\n\n${url("/en/account/mentor")}${sign.en}` },
  mentorApplication: (lang: Locale, m: { approved: boolean; note?: string | null }) =>
    lang === "ar"
      ? { subject: m.approved ? "أصبحت مرشدًا على ميكسلات" : "بخصوص طلبك لتصبح مرشدًا", body: `${m.approved ? "تمت الموافقة على طلبك، وملفك ظاهر الآن في قائمة المرشدين. يمكنك تعديله من مساحة المرشد." : "راجع فريق ميكسلات طلبك ولم يوافق عليه حاليًا."}${m.note ? `\n\nملاحظة الفريق: ${m.note}` : ""}\n\n${url("/ar/account/mentor")}${sign.ar}` }
      : { subject: m.approved ? "You're now a Mixlat mentor" : "About your mentor application", body: `${m.approved ? "Your application was approved and your profile is now listed. You can edit it from your mentor workspace." : "The Mixlat team reviewed your application and could not approve it for now."}${m.note ? `\n\nNote from the team: ${m.note}` : ""}\n\n${url("/en/account/mentor")}${sign.en}` },
};
