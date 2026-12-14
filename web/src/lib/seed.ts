import type { DatabaseSync } from "node:sqlite";
import { DEFAULT_COHORTS, DEFAULT_MEDIA_ITEMS, DEFAULT_MENTORS } from "./programs";
import { hashPassword, unusablePasswordHash } from "./password";

/**
 * Development seed. Everything here is SAMPLE data (is_sample = 1) for local
 * work only. Plan §19 requires real, verified content at launch: sample rows
 * must be deleted before any public release (see README).
 */
/**
 * Whether sample (demo) content may be loaded. On by default in development, off in production so a new live
 * database starts clean. Override with MIXLAT_SAMPLE_DATA=1 (e.g. a staging demo) or =0.
 */
export function sampleDataEnabled() {
  const flag = process.env.MIXLAT_SAMPLE_DATA;
  if (flag === "1") return true;
  if (flag === "0") return false;
  return process.env.NODE_ENV !== "production";
}

export function seedDatabase(conn: DatabaseSync) {
  const now = new Date().toISOString();
  const adminEmail = process.env.MIXLAT_ADMIN_EMAIL;
  const adminPassword = process.env.MIXLAT_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error(
      "Set MIXLAT_ADMIN_EMAIL and MIXLAT_ADMIN_PASSWORD in web/.env.local before first run (see README).",
    );
  }

  conn.exec("BEGIN");
  try {
    const insertUser = conn.prepare(
      `INSERT INTO users (email, name, password_hash, city, headline, bio, locale, visibility, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const addRole = conn.prepare("INSERT INTO user_roles (user_id, role) VALUES (?, ?)");

    const admin = insertUser.run(
      adminEmail, "Mixlat Admin", hashPassword(adminPassword), "baghdad",
      "Platform administrator", null, "en", "private", now,
    );
    const adminId = Number(admin.lastInsertRowid);
    for (const r of ["member", "admin", "organizer", "editor"]) addRole.run(adminId, r);

    if (!sampleDataEnabled()) {
      // Production: only the admin account; real content is added through the site.
      conn.prepare(
        "INSERT INTO audit_log (actor_id, action, target_type, target_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run(adminId, "seed", "system", null, "Created the admin account (sample data is off)", now);
      conn.exec("UPDATE users SET email_verified_at = created_at");
      conn.exec("COMMIT");
      return;
    }

    const founders = [
      ["Sara Al-Hassan", "baghdad", "Co-founder & CEO, Tigris Pay"],
      ["Karwan Aziz", "erbil", "Founder, Zagros Health"],
      ["Ali Kadhim", "basra", "CEO, Shatt Logistics"],
      ["Noor Jaber", "baghdad", "Founder, Babil Learn"],
      ["Dilan Omer", "sulaymaniyah", "Co-founder, Sulay Agri"],
      ["Hassan Mahdi", "basra", "Founder, Nakhla Foods"],
      ["Shna Rasul", "erbil", "CTO, Ishtar Code"],
      ["Mustafa Salim", "baghdad", "Founder, Rafidain Solar"],
    ] as const;
    const founderIds = founders.map(([name, city, headline], i) => {
      const r = insertUser.run(
        `sample.founder${i + 1}@mixlat.local`, name, unusablePasswordHash(), city, headline,
        "Sample founder profile for local development.", "en", "public", now,
      );
      const id = Number(r.lastInsertRowid);
      addRole.run(id, "member");
      addRole.run(id, "founder");
      return id;
    });

    const insertStartup = conn.prepare(
      `INSERT INTO startups (slug, name_en, name_ar, tagline_en, tagline_ar, about_en, about_ar, sector, city, stage,
        team_size, business_model, website, founded_year, brand_color, affiliation, verification, featured,
        fundraising_status, owner_id, is_sample, created_at, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    );
    const addMember = conn.prepare("INSERT INTO startup_members (startup_id, user_id, title) VALUES (?, ?, ?)");
    const addUpdate = conn.prepare("INSERT INTO startup_updates (startup_id, body, created_at) VALUES (?, ?, ?)");

    const startups = [
      ["tigris-pay", "Tigris Pay", "دجلة باي", "Simple payments for Iraqi merchants",
        "مدفوعات سهلة للتجّار في العراق",
        "Tigris Pay lets small shops accept card and wallet payments from one phone app, with daily settlement in IQD.",
        "تتيح دجلة باي للمحال الصغيرة قبول المدفوعات بالبطاقات والمحافظ الإلكترونية من تطبيق واحد، مع تسوية يومية بالدينار العراقي.",
        "fintech", "baghdad", "early", "6-20", "b2b", "#0D3B43", "verified", 1, "raising"],
      ["zagros-health", "Zagros Health", "زاغروس هيلث", "Book trusted doctors in minutes",
        "احجز موعدك مع أطباء موثوقين خلال دقائق",
        "Zagros Health connects patients in the Kurdistan Region with clinics for online booking and follow-ups.",
        "تربط زاغروس هيلث المرضى في إقليم كردستان بالعيادات للحجز الإلكتروني والمتابعة.",
        "healthtech", "erbil", "mvp", "6-20", "b2c", "#1F7A6D", "verified", 1, null],
      ["shatt-logistics", "Shatt Logistics", "شط اللوجستية", "Last-mile delivery for southern Iraq",
        "توصيل الميل الأخير لجنوب العراق",
        "Shatt Logistics runs a driver network and routing software for e-commerce deliveries across Basra.",
        "تدير شط اللوجستية شبكة سائقين وبرنامج توجيه لتوصيل طلبات التجارة الإلكترونية في البصرة.",
        "logistics", "basra", "growth", "21-50", "b2b", "#FF5733", "verified", 1, null],
      ["babil-learn", "Babil Learn", "بابل للتعلّم", "Exam prep that fits every student",
        "تحضير للامتحانات يناسب كل طالب",
        "Babil Learn offers Arabic-first video lessons and practice tests for Iraqi secondary students.",
        "تقدّم بابل للتعلّم دروسًا مرئية واختبارات تدريبية باللغة العربية لطلاب المرحلة الثانوية في العراق.",
        "edtech", "baghdad", "early", "6-20", "b2c", "#5B4CDB", "verified", 0, null],
      ["sulay-agri", "Sulay Agri", "سليماني أغري", "Smart irrigation for small farms",
        "ري ذكي للمزارع الصغيرة",
        "Sulay Agri builds low-cost soil sensors and an SMS advisory service for farmers.",
        "تصنع سليماني أغري حساسات تربة منخفضة التكلفة وخدمة إرشاد زراعي عبر الرسائل القصيرة.",
        "agritech", "sulaymaniyah", "mvp", "1-5", "hardware", "#3E8E41", "pending", 0, null],
      ["nakhla-foods", "Nakhla Foods", "نخلة فودز", "Premium Iraqi dates, direct to buyers",
        "تمور عراقية فاخرة مباشرة للمشترين",
        "Nakhla Foods sources dates from Basra growers and sells to regional retailers online.",
        "تشتري نخلة فودز التمور من مزارعي البصرة وتبيعها لتجّار التجزئة في المنطقة عبر الإنترنت.",
        "ecommerce", "basra", "early", "6-20", "marketplace", "#B5651D", "verified", 0, null],
      ["ishtar-code", "Ishtar Code", "عشتار كود", "Arabic speech AI for customer service",
        "ذكاء اصطناعي للكلام العربي لخدمة العملاء",
        "Ishtar Code trains Iraqi-dialect speech models that power call-centre automation.",
        "تدرّب عشتار كود نماذج كلام باللهجة العراقية لأتمتة مراكز الاتصال.",
        "software", "erbil", "mvp", "6-20", "saas", "#C2185B", "self_reported", 0, null],
      ["rafidain-solar", "Rafidain Solar", "الرافدين للطاقة الشمسية", "Rooftop solar on monthly plans",
        "طاقة شمسية على الأسطح بأقساط شهرية",
        "Rafidain Solar installs rooftop systems for homes and shops with pay-as-you-go financing through partners.",
        "تركّب الرافدين للطاقة الشمسية أنظمة على أسطح المنازل والمحال بأقساط ميسّرة عبر شركاء تمويل.",
        "cleantech", "baghdad", "idea", "1-5", "b2c", "#F2A900", "pending", 0, null],
    ] as const;

    const startupIds: number[] = [];
    startups.forEach((s, i) => {
      const [slug, nameEn, nameAr, tagEn, tagAr, aboutEn, aboutAr, sector, city, stage, team, model, color,
        verification, featured, fundraising] = s;
      const r = insertStartup.run(
        slug, nameEn, nameAr, tagEn, tagAr, aboutEn, aboutAr, sector, city, stage, team, model,
        `https://example.com/${slug}`, 2021 + (i % 4), color,
        i % 2 === 0 ? "Sample accelerator cohort" : null,
        verification, featured, fundraising, founderIds[i], now,
        verification === "verified" ? now : null,
      );
      const id = Number(r.lastInsertRowid);
      startupIds.push(id);
      addMember.run(id, founderIds[i], i === 6 ? "CTO" : "Founder & CEO");
      addUpdate.run(id, `${nameEn} shared a product update (sample).`, now);
    });

    const insertEvent = conn.prepare(
      `INSERT INTO events (slug, title_en, title_ar, summary_en, summary_ar, type, format, city, venue,
        starts_at, ends_at, capacity, status, agenda_json, speakers_json, organizer_id, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, 1, ?)`,
    );
    const agenda = JSON.stringify([
      { time: "18:00", en: "Doors open & networking", ar: "الاستقبال والتعارف" },
      { time: "18:30", en: "Founder talks", ar: "كلمات المؤسسين" },
      { time: "19:30", en: "Panel & open Q&A", ar: "جلسة نقاش وأسئلة مفتوحة" },
      { time: "20:30", en: "Close", ar: "الختام" },
    ]);
    const speakers = JSON.stringify([
      { name: "Sara Al-Hassan", role: "Tigris Pay" },
      { name: "Karwan Aziz", role: "Zagros Health" },
    ]);
    const events = [
      ["connect-baghdad-jan", "Mixlat Connect: Baghdad", "ميكسلات كونكت: بغداد",
        "An evening of founder and investor networking in Baghdad.", "أمسية تعارف بين المؤسسين والمستثمرين في بغداد.",
        "meetup", "in_person", "baghdad", "Sample venue, Karrada", "2027-01-21T18:00:00", "2027-01-21T21:00:00", 120],
      ["talks-fundraising-erbil", "Mixlat Talks: Fundraising Basics", "ميكسلات توكس: أساسيات جمع التمويل",
        "A practical workshop on preparing your first fundraising round.", "ورشة عملية حول التحضير لجولة التمويل الأولى.",
        "workshop", "hybrid", "erbil", "Sample venue, Erbil", "2027-02-04T17:00:00", "2027-02-04T19:30:00", 60],
      ["connect-basra-feb", "Mixlat Connect: Basra", "ميكسلات كونكت: البصرة",
        "Meet founders building logistics, trade and food businesses in the south.",
        "تعرّف على مؤسسين يبنون أعمالًا في اللوجستيات والتجارة والغذاء في الجنوب.",
        "meetup", "in_person", "basra", "Sample venue, Basra", "2027-02-18T18:00:00", "2027-02-18T21:00:00", 80],
      ["talks-product-online", "Mixlat Talks: Building for Arabic Users", "ميكسلات توكس: البناء للمستخدم العربي",
        "Online session on Arabic-first product design and RTL interfaces.", "جلسة عبر الإنترنت حول تصميم المنتجات للمستخدم العربي والواجهات من اليمين إلى اليسار.",
        "talk", "online", "online", "Online (link sent after registration)", "2027-03-03T19:00:00", "2027-03-03T20:30:00", 300],
    ] as const;
    for (const e of events) {
      insertEvent.run(...e, agenda, speakers, adminId, now);
    }

    const insertOpp = conn.prepare(
      `INSERT INTO opportunities (title_en, title_ar, org_name, category, city, stage, deadline, apply_url,
        description_en, description_ar, status, startup_id, submitted_by, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    );
    const opps = [
      ["Backend Engineer (Node.js)", "مهندس برمجيات خلفية (Node.js)", "Tigris Pay", "job", "baghdad", "any",
        "2027-01-31", "Build payment APIs used by thousands of Iraqi merchants.", "بناء واجهات برمجة للمدفوعات يستخدمها آلاف التجّار.", "published", 0],
      ["Growth Marketer", "مسوّق نمو", "Zagros Health", "job", "erbil", "any", "2027-01-20",
        "Own patient acquisition campaigns across the Kurdistan Region.", "قيادة حملات استقطاب المرضى في إقليم كردستان.", "published", 1],
      ["Sample Women Founders Grant", "منحة تجريبية للمؤسِّسات", "Sample Foundation", "grant", "online", "idea",
        "2027-02-15", "Non-dilutive grants for women-led early-stage startups.", "منح غير مستردة للشركات الناشئة التي تقودها نساء.", "published", null],
      ["Sample Accelerator — Cohort 4", "مسرّعة تجريبية — الدفعة الرابعة", "Sample Accelerator", "accelerator", "baghdad", "mvp",
        "2027-02-01", "12-week program with mentoring and demo day.", "برنامج لمدة ١٢ أسبوعًا مع إرشاد ويوم عرض.", "published", null],
      ["Sample Fintech Challenge", "تحدي التقنية المالية التجريبي", "Sample Bank", "competition", "online", "any",
        "2027-03-10", "Pitch a solution for digital payments in rural Iraq.", "قدّم حلًا للمدفوعات الرقمية في الريف العراقي.", "published", null],
      ["Logistics Software Tender", "مناقصة برمجيات لوجستية", "Sample Port Operator", "tender", "basra", "growth",
        "2027-01-25", "Tender for a fleet tracking system.", "مناقصة لنظام تتبع أسطول.", "published", null],
      ["Call for Mentors 2027", "دعوة للمرشدين ٢٠٢٧", "Mixlat", "call", "online", "any",
        "2027-02-28", "Experienced operators: apply to mentor Iraqi founders.", "للخبراء: قدّموا لإرشاد المؤسسين العراقيين.", "published", null],
      ["Sample Climate Grant", "منحة المناخ التجريبية", "Sample NGO", "grant", "sulaymaniyah", "any",
        "2027-02-20", "Submitted by a partner and waiting for moderation.", "مقدّمة من شريك وبانتظار المراجعة.", "pending", null],
    ] as const;
    for (const o of opps) {
      const [tEn, tAr, org, cat, city, stage, deadline, dEn, dAr, status, startupIdx] = o;
      insertOpp.run(
        tEn, tAr, org, cat, city, stage, deadline, "https://example.com/apply", dEn, dAr, status,
        startupIdx === null ? null : startupIds[startupIdx], adminId, now,
      );
    }

    conn.prepare(
      `INSERT INTO partner_inquiries (org_name, contact_name, email, kind, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'new', ?)`,
    ).run("Sample Telecom Co.", "Sample Contact", "partner@example.com", "sponsorship",
      "We would like to sponsor Mixlat Connect in Erbil. (sample)", now);

    conn.prepare(
      "INSERT INTO audit_log (actor_id, action, target_type, target_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(adminId, "seed", "system", null, "Loaded sample development data", now);

    seedProgramsAndEcosystem(conn);
    conn.exec("UPDATE users SET email_verified_at = created_at"); // seeded accounts count as confirmed
    conn.exec("COMMIT");
  } catch (err) {
    conn.exec("ROLLBACK");
    throw err;
  }
}


/**
 * Seeds sample mentors, media/toolkits, cohorts, and vetted investor profiles.
 * Safe to call both on a fresh database and inside `migrate()` when upgrading an existing DB.
 */
export function seedProgramsAndEcosystem(conn: DatabaseSync) {
  const now = new Date().toISOString();

  const mentorCount = (conn.prepare("SELECT COUNT(*) AS n FROM mentors").get() as { n: number }).n;
  if (mentorCount === 0) {
    // Link first sample mentor to sample founder #4 if present so Mentor Workspace can also be previewed cleanly.
    const sampleMentorUser = conn.prepare("SELECT id FROM users WHERE email = 'sample.founder4@mixlat.local'").get() as { id: number } | undefined;
    if (sampleMentorUser) {
      conn.prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, 'mentor')").run(sampleMentorUser.id);
    }
    const insMentor = conn.prepare(
      `INSERT INTO mentors (id, user_id, name_en, name_ar, initials_en, initials_ar, role_en, role_ar, expertise, city, bio_en, bio_ar, availability_en, availability_ar, brand_color, status, is_sample, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'vetted', 1, ?)`,
    );
    DEFAULT_MENTORS.forEach((m, i) => {
      insMentor.run(
        m.id,
        i === 0 && sampleMentorUser ? sampleMentorUser.id : null,
        m.nameEn, m.nameAr, m.initialsEn, m.initialsAr, m.roleEn, m.roleAr,
        m.expertise, m.city, m.bioEn, m.bioAr, m.availabilityEn, m.availabilityAr, m.brandColor, now,
      );
    });
  }

  const mediaCount = (conn.prepare("SELECT COUNT(*) AS n FROM media_items").get() as { n: number }).n;
  if (mediaCount === 0) {
    const insMedia = conn.prepare(
      `INSERT INTO media_items (id, kind, kind_en, kind_ar, title_en, title_ar, summary_en, summary_ar, guest_en, guest_ar, duration_en, duration_ar, cover_image, url, sponsored, status, is_sample, published_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'published', 1, ?, ?)`,
    );
    for (const item of DEFAULT_MEDIA_ITEMS) {
      insMedia.run(
        item.id, item.kind, item.kindEn, item.kindAr, item.titleEn, item.titleAr,
        item.summaryEn, item.summaryAr, item.guestOrAuthor, item.guestOrAuthorAr,
        item.durationOrRead, item.durationOrReadAr, item.coverImage, item.sponsored ? 1 : 0, item.publishedAt, now,
      );
    }
  }

  const cohortCount = (conn.prepare("SELECT COUNT(*) AS n FROM cohorts").get() as { n: number }).n;
  if (cohortCount === 0) {
    const insCohort = conn.prepare(
      `INSERT INTO cohorts (slug, partner_id, title_en, title_ar, summary_en, summary_ar, city, stage, deadline, starts_at, status, is_sample, created_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1, ?)`,
    );
    for (const c of DEFAULT_COHORTS) {
      insCohort.run(c.slug, c.titleEn, c.titleAr, c.summaryEn, c.summaryAr, c.city, c.stage, c.deadline, c.startsAt, now);
    }
  }

  const investorCount = (conn.prepare("SELECT COUNT(*) AS n FROM investor_profiles").get() as { n: number }).n;
  if (investorCount === 0) {
    const insertUser = conn.prepare(
      `INSERT OR IGNORE INTO users (email, name, password_hash, city, headline, bio, locale, visibility, created_at, email_verified_at)
       VALUES (?, ?, ?, ?, ?, ?, 'en', 'public', ?, ?)`,
    );
    const getUser = conn.prepare("SELECT id FROM users WHERE email = ?");
    const addRole = conn.prepare("INSERT OR IGNORE INTO user_roles (user_id, role) VALUES (?, ?)");
    const insInv = conn.prepare(
      `INSERT OR IGNORE INTO investor_profiles (user_id, org_name, investor_kind, thesis_en, thesis_ar, sectors_json, stages_json, cities_json, website, evidence, status, is_sample, created_at, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Sample vetted ecosystem investor.', 'verified', 1, ?, ?)`,
    );

    const sampleInvestors = [
      {
        email: "sample.investor1@mixlat.local",
        name: "Zaid Al-Rawi",
        city: "baghdad",
        headline: "Managing Partner, Euphrates Seed Syndicate",
        org: "Euphrates Seed Syndicate",
        kind: "angel",
        thesisEn: "Pre-seed & seed B2B software, merchant payments, and logistics infrastructure across central & southern Iraq.",
        thesisAr: "استثمارات ما قبل التأسيس والتأسيس في برمجيات الشركات والمدفوعات واللوجستيات في وسط وجنوب العراق.",
        sectors: ["fintech", "logistics", "software", "ecommerce"],
        stages: ["mvp", "early"],
        cities: ["baghdad", "basra", "najaf"],
        website: "https://example.com/euphrates-syndicate",
      },
      {
        email: "sample.investor2@mixlat.local",
        name: "Havin Goran",
        city: "erbil",
        headline: "Program Investment Lead, Zagros Impact Fund",
        org: "Zagros Impact Fund",
        kind: "dfi",
        thesisEn: "Blended grants and early growth capital for climate, healthcare, and SME digitization teams in KRI and federal Iraq.",
        thesisAr: "منح مختلطة ورأس مال نمو مبكر لشركات المناخ والصحة ورقمنة المشاريع الصغيرة في الإقليم وبغداد.",
        sectors: ["healthtech", "cleantech", "agritech", "edtech"],
        stages: ["early", "growth"],
        cities: ["erbil", "sulaymaniyah", "baghdad", "mosul"],
        website: "https://example.com/zagros-impact",
      },
    ];

    for (const inv of sampleInvestors) {
      insertUser.run(inv.email, inv.name, unusablePasswordHash(), inv.city, inv.headline, inv.thesisEn, now, now);
      const u = getUser.get(inv.email) as { id: number } | undefined;
      if (u) {
        addRole.run(u.id, "member");
        addRole.run(u.id, "investor");
        insInv.run(
          u.id, inv.org, inv.kind, inv.thesisEn, inv.thesisAr,
          JSON.stringify(inv.sectors), JSON.stringify(inv.stages), JSON.stringify(inv.cities),
          inv.website, now, now,
        );
      }
    }
  }
}
