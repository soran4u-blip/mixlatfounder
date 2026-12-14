import { getDict } from "../data/i18n";
import { nowStamp, todayIso } from "../utils/format";
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  SEED_AUDIT,
  SEED_EVENTS,
  SEED_INTROS,
  SEED_MEDIA,
  SEED_MENTORS,
  SEED_OPPORTUNITIES,
  SEED_OUTBOX,
  SEED_PARTNERS,
  SEED_STARTUPS,
} from "../data/seed";
import type {
  ApplicationRecord,
  AuditEntry,
  EventItem,
  IntroRequest,
  Locale,
  MediaEpisode,
  Mentor,
  MentorshipRequest,
  Opportunity,
  OutboxMessage,
  Partner,
  PartnerInquiry,
  RouteTab,
  Startup,
  StartupMember,
  TicketRegistration,
  WatermarkedDeckLink,
} from "../types/mixlat";

interface InvestorProfileState {
  vetted: boolean;
  name: string;
  org: string;
  email: string;
}

interface EcosystemState {
  lang: Locale;
  activeTab: RouteTab;
  startups: Startup[];
  events: EventItem[];
  opportunities: Opportunity[];
  partners: Partner[];
  mentors: Mentor[];
  mediaEpisodes: MediaEpisode[];
  tickets: TicketRegistration[];
  intros: IntroRequest[];
  mentorshipRequests: MentorshipRequest[];
  readinessChecked: string[];
  deckLinks: WatermarkedDeckLink[];
  watchlistIds: string[];
  investorProfile: InvestorProfileState;
  applications: ApplicationRecord[];
  inquiries: PartnerInquiry[];
  outbox: OutboxMessage[];
  auditLog: AuditEntry[];
}

interface EcosystemContextValue extends EcosystemState {
  setLang: (lang: Locale) => void;
  toggleLang: () => void;
  setActiveTab: (tab: RouteTab) => void;
  workspaceSubTab: "submit" | "tickets" | "intros" | "investor" | "admin";
  setWorkspaceSubTab: (tab: "submit" | "tickets" | "intros" | "investor" | "admin") => void;
  directoryCityFilter: string;
  setDirectoryCityFilter: (city: string) => void;
  directorySectorFilter: string;
  setDirectorySectorFilter: (sector: string) => void;
  oppCategoryFilter: string;
  setOppCategoryFilter: (cat: string) => void;
  oppWindowFilter: "all" | "7" | "30";
  setOppWindowFilter: (win: "all" | "7" | "30") => void;
  registerForEvent: (eventId: string, name: string, email: string, phone?: string) => TicketRegistration;
  directoryQuery: string;
  setDirectoryQuery: (q: string) => void;
  checkInTicket: (ticketId: string) => void;
  checkInByCode: (code: string) => "ok" | "duplicate" | "missing";
  submitIntroRequest: (payload: {
    startupId: string;
    requesterName: string;
    requesterOrg: string;
    requesterEmail: string;
    note: string;
  }) => void;
  decideIntroRequest: (introId: string, decision: "accepted" | "declined") => void;
  requestMentorship: (payload: {
    mentorId: string;
    founderName: string;
    founderEmail: string;
    startupName: string;
    topic: string;
  }) => boolean;
  updateMentorshipStatus: (id: string, status: MentorshipRequest["status"]) => void;
  toggleReadinessItem: (itemId: string) => void;
  createWatermarkedDeckLink: (startupId: string, recipientEmail: string) => WatermarkedDeckLink;
  revokeWatermarkedDeckLink: (linkId: string) => void;
  toggleWatchlist: (startupId: string) => void;
  setInvestorProfile: (patch: Partial<InvestorProfileState>) => void;
  updateStartup: (
    startupId: string,
    patch: {
      taglineEn?: string;
      aboutEn?: string;
      stage?: string;
      website?: string;
      fundraising?: "raising" | null;
      raiseRound?: string | null;
      raiseInstrument?: string | null;
      tractionSummaryEn?: string;
      deckUrl?: string;
      verificationDocNote?: string;
    }
  ) => void;
  addStartupUpdate: (startupId: string, textEn: string, textAr?: string) => void;
  addStartupMember: (startupId: string, member: StartupMember) => void;
  removeStartupMember: (startupId: string, memberName: string) => void;
  applyToOpportunity: (payload: {
    opportunityId: string;
    applicantName: string;
    applicantEmail: string;
    portfolioUrl: string;
    pitch: string;
  }) => void;
  submitOpportunity: (payload: {
    titleEn: string;
    titleAr: string;
    orgName: string;
    category: Opportunity["category"];
    city: string;
    stage: string;
    deadline: string;
    descriptionEn: string;
  }) => void;
  publishOpportunity: (oppId: string) => void;
  submitStartup: (payload: {
    nameEn: string;
    nameAr: string;
    taglineEn: string;
    taglineAr: string;
    aboutEn: string;
    sector: string;
    city: string;
    stage: string;
    model: string;
    teamSize: string;
    website: string;
    founderName: string;
    fundraising?: "raising" | null;
    raiseRound?: string | null;
    raiseInstrument?: string | null;
    verificationDocNote?: string;
  }) => Startup;
  verifyStartup: (startupId: string) => void;
  submitPartnerInquiry: (payload: {
    orgName: string;
    contactName: string;
    email: string;
    kind: string;
    message: string;
  }) => void;
  deleteSampleData: () => void;
  eraseMyData: () => void;
}

// Bump when the seed data or saved shape changes, so returning visitors get fresh data.
const STORAGE_KEY = "mixlat_ecosystem_v4";
const OLD_STORAGE_KEYS = ["mixlat_ecosystem_v2", "mixlat_ecosystem_v3"];
const VALID_TABS: RouteTab[] = [
  "home",
  "startups",
  "events",
  "opportunities",
  "programs",
  "partners",
  "about",
  "workspace",
];

const EcosystemContext = createContext<EcosystemContextValue | null>(null);

function loadPersisted(): Partial<EcosystemState> {
  try {
    for (const k of OLD_STORAGE_KEYS) localStorage.removeItem(k);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<EcosystemState>;
  } catch {
    return {};
  }
}

function getInitialUrlParams() {
  if (typeof window === "undefined") return { tab: "home" as RouteTab, city: "all", lang: null as Locale | null };
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get("tab") as RouteTab | null;
  const cityParam = params.get("city");
  const langParam = params.get("lang");
  return {
    lang: langParam === "ar" || langParam === "en" ? (langParam as Locale) : null,
    tab: tabParam && VALID_TABS.includes(tabParam) ? tabParam : ("home" as RouteTab),
    city: cityParam || "all",
  };
}

export function EcosystemProvider({ children }: { children: React.ReactNode }) {
  const initial = typeof window !== "undefined" ? loadPersisted() : {};
  const urlInit = getInitialUrlParams();

  // A ?lang= in the link wins over the saved choice, so shared links open in the sender's language.
  const [lang, setLangState] = useState<Locale>(urlInit.lang ?? (initial.lang === "ar" ? "ar" : "en"));
  const [activeTab, setActiveTabState] = useState<RouteTab>(urlInit.tab);
  const [workspaceSubTab, setWorkspaceSubTab] = useState<"submit" | "tickets" | "intros" | "investor" | "admin">("submit");
  const [directoryCityFilter, setDirectoryCityFilter] = useState<string>(urlInit.city);
  const [directorySectorFilter, setDirectorySectorFilter] = useState<string>("all");
  const [oppCategoryFilter, setOppCategoryFilter] = useState<string>("all");
  const [oppWindowFilter, setOppWindowFilter] = useState<"all" | "7" | "30">("all");
  // Search text handed from the home-page search box to the startup directory.
  const [directoryQuery, setDirectoryQuery] = useState("");

  const [startups, setStartups] = useState<Startup[]>(
    initial.startups ?? SEED_STARTUPS
  );
  const [events, setEvents] = useState<EventItem[]>(
    initial.events ?? SEED_EVENTS
  );
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    initial.opportunities ?? SEED_OPPORTUNITIES
  );
  const [partners] = useState<Partner[]>(SEED_PARTNERS);
  const [mentors] = useState<Mentor[]>(SEED_MENTORS);
  const [mediaEpisodes] = useState<MediaEpisode[]>(SEED_MEDIA);
  const [tickets, setTickets] = useState<TicketRegistration[]>(initial.tickets ?? []);
  const [intros, setIntros] = useState<IntroRequest[]>(
    initial.intros ?? SEED_INTROS
  );
  const [mentorshipRequests, setMentorshipRequests] = useState<MentorshipRequest[]>(
    initial.mentorshipRequests ?? []
  );
  const [readinessChecked, setReadinessChecked] = useState<string[]>(
    initial.readinessChecked ?? ["reg"]
  );
  const [deckLinks, setDeckLinks] = useState<WatermarkedDeckLink[]>(initial.deckLinks ?? []);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(initial.watchlistIds ?? []);
  const [investorProfile, setInvestorProfileState] = useState<InvestorProfileState>(
    initial.investorProfile ?? {
      vetted: false,
      name: "",
      org: "",
      email: "",
    }
  );
  const [applications, setApplications] = useState<ApplicationRecord[]>(initial.applications ?? []);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>(initial.inquiries ?? []);
  const [outbox, setOutbox] = useState<OutboxMessage[]>(
    initial.outbox ?? SEED_OUTBOX
  );
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(
    initial.auditLog ?? SEED_AUDIT
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    // Keep the language in the address so each language has its own shareable, indexable URL.
    const url = new URL(window.location.href);
    if (url.searchParams.get("lang") !== lang) {
      url.searchParams.set("lang", lang);
      window.history.replaceState({}, "", url.toString());
    }
  }, [lang]);

  useEffect(() => {
    const base = lang === "ar" ? "ميكسلات — منظومة ريادة الأعمال والابتكار في العراق" : "Mixlat — Iraq's Entrepreneurship & Innovation Ecosystem";
    const nav = getDict(lang).nav as Record<string, string>;
    document.title = activeTab === "home" || !nav[activeTab] ? base : `${nav[activeTab]} · ${lang === "ar" ? "ميكسلات" : "Mixlat"}`;
  }, [lang, activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          lang,
          startups,
          events,
          opportunities,
          tickets,
          intros,
          mentorshipRequests,
          readinessChecked,
          deckLinks,
          watchlistIds,
          investorProfile,
          applications,
          inquiries,
          outbox,
          auditLog,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    lang,
    startups,
    events,
    opportunities,
    tickets,
    intros,
    mentorshipRequests,
    readinessChecked,
    deckLinks,
    watchlistIds,
    investorProfile,
    applications,
    inquiries,
    outbox,
    auditLog,
  ]);

  const setActiveTab = (tab: RouteTab) => {
    setActiveTabState(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "home") url.searchParams.delete("tab");
      else url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };



  const appendAudit = (actor: string, action: string, target: string) => {
    setAuditLog((prev) => [
      { id: `aud-${Date.now()}`, timestamp: nowStamp(), actor, action, target },
      ...prev,
    ]);
  };

  const queueMessage = (
    channel: "email" | "whatsapp",
    recipient: string,
    subject: string,
    preview: string
  ) => {
    setOutbox((prev) => [
      { id: `out-${Date.now()}-${Math.random()}`, channel, recipient, subject, preview, createdAt: nowStamp() },
      ...prev,
    ]);
  };

  const setLang = (next: Locale) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === "en" ? "ar" : "en"));

  const registerForEvent = (eventId: string, name: string, email: string, phone?: string): TicketRegistration => {
    const code = `MX-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(
      100 + Math.random() * 900
    )}`;
    const ticket: TicketRegistration = {
      id: `tkt-${Date.now()}`,
      eventId,
      code,
      attendeeName: name,
      attendeeEmail: email,
      createdAt: todayIso(),
      checkedIn: false,
    };
    setTickets((prev) => [ticket, ...prev]);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, registered: Math.min(ev.capacity, ev.registered + 1) } : ev
      )
    );
    const evTitle = events.find((e) => e.id === eventId)?.titleEn ?? eventId;
    queueMessage(
      "email",
      email,
      `Your QR pass for ${evTitle}`,
      `Ticket code ${code} confirmed for ${name}.`
    );
    // WhatsApp reminders need a phone number; without one the reminder goes by email.
    queueMessage(
      phone ? "whatsapp" : "email",
      phone ?? email,
      `${evTitle} — 24h Reminder Scheduled`,
      `QR pass ${code} will be sent via WhatsApp Business API 24h before doors open.`
    );
    appendAudit("Member", "Registered event QR ticket", `${evTitle} (${code})`);
    return ticket;
  };

  const checkInTicket = (ticketId: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, checkedIn: true } : t))
    );
    const tkt = tickets.find((t) => t.id === ticketId);
    if (tkt) appendAudit("Event Organizer", "Checked in QR pass", tkt.code);
  };

  const checkInByCode = (code: string): "ok" | "duplicate" | "missing" => {
    const normalized = code.trim().toUpperCase();
    const found = tickets.find((t) => t.code.toUpperCase() === normalized);
    if (!found) return "missing";
    if (found.checkedIn) return "duplicate";
    checkInTicket(found.id);
    return "ok";
  };

  const submitIntroRequest: EcosystemContextValue["submitIntroRequest"] = (payload) => {
    const record: IntroRequest = {
      id: `int-${Date.now()}`,
      ...payload,
      status: "pending_founder",
      createdAt: todayIso(),
    };
    setIntros((prev) => [record, ...prev]);
    const stName = startups.find((s) => s.id === payload.startupId)?.nameEn ?? payload.startupId;
    queueMessage(
      "email",
      payload.requesterEmail,
      `Intro request sent to ${stName}`,
      `Awaiting founder double-opt-in approval before contact details are shared.`
    );
    appendAudit(payload.requesterName, "Requested double-opt-in intro", stName);
  };

  const decideIntroRequest = (introId: string, decision: "accepted" | "declined") => {
    setIntros((prev) =>
      prev.map((item) => (item.id === introId ? { ...item, status: decision } : item))
    );
    const item = intros.find((i) => i.id === introId);
    if (item) {
      queueMessage(
        "email",
        item.requesterEmail,
        decision === "accepted" ? "Warm introduction accepted" : "Warm introduction declined",
        decision === "accepted"
          ? "Founder accepted your intro request and shared direct contact."
          : "Founder declined the introduction request at this time."
      );
      appendAudit(
        "Founder",
        decision === "accepted" ? "Accepted warm intro (contact shared)" : "Declined warm intro",
        item.requesterOrg
      );
    }
  };

  const requestMentorship: EcosystemContextValue["requestMentorship"] = (payload) => {
    const activeCount = mentorshipRequests.filter((m) => m.status === "active").length;
    if (activeCount >= 2) return false;
    const req: MentorshipRequest = {
      id: `mntreq-${Date.now()}`,
      ...payload,
      status: "active",
      createdAt: todayIso(),
    };
    setMentorshipRequests((prev) => [req, ...prev]);
    const mName = mentors.find((m) => m.id === payload.mentorId)?.nameEn ?? payload.mentorId;
    queueMessage(
      "email",
      payload.founderEmail,
      `Mentorship request logged with ${mName}`,
      `Topic: ${payload.topic}`
    );
    appendAudit(payload.founderName, "Requested 1-on-1 mentorship", mName);
    return true;
  };

  const updateMentorshipStatus = (id: string, status: MentorshipRequest["status"]) => {
    setMentorshipRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
    appendAudit("Mentor / Founder", `Marked mentorship ${status}`, id);
  };

  const toggleReadinessItem = (itemId: string) => {
    setReadinessChecked((prev) =>
      prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]
    );
  };

  const createWatermarkedDeckLink = (
    startupId: string,
    recipientEmail: string
  ): WatermarkedDeckLink => {
    const exp = todayIso(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    const link: WatermarkedDeckLink = {
      id: `dl-${Date.now()}`,
      startupId,
      recipientEmail,
      token: `WM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      expiresAt: exp,
      createdAt: todayIso(),
      revoked: false,
    };
    setDeckLinks((prev) => [link, ...prev]);
    const stName = startups.find((s) => s.id === startupId)?.nameEn ?? startupId;
    appendAudit("Founder", "Generated 7-day watermarked deck link", `${stName} → ${recipientEmail}`);
    return link;
  };

  const revokeWatermarkedDeckLink = (linkId: string) => {
    setDeckLinks((prev) => prev.map((l) => (l.id === linkId ? { ...l, revoked: true } : l)));
    const found = deckLinks.find((l) => l.id === linkId);
    if (found) appendAudit("Founder", "Revoked watermarked deck link", `${found.token} (${found.recipientEmail})`);
  };

  const toggleWatchlist = (startupId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(startupId) ? prev.filter((id) => id !== startupId) : [...prev, startupId]
    );
  };

  const setInvestorProfile = (patch: Partial<InvestorProfileState>) => {
    setInvestorProfileState((prev) => ({ ...prev, ...patch }));
  };

  const updateStartup: EcosystemContextValue["updateStartup"] = (startupId, patch) => {
    setStartups((prev) =>
      prev.map((s) => {
        if (s.id !== startupId) return s;
        return {
          ...s,
          taglineEn: patch.taglineEn !== undefined ? patch.taglineEn : s.taglineEn,
          taglineAr: patch.taglineEn !== undefined && !s.isSample ? patch.taglineEn : s.taglineAr,
          aboutEn: patch.aboutEn !== undefined ? patch.aboutEn : s.aboutEn,
          aboutAr: patch.aboutEn !== undefined && !s.isSample ? patch.aboutEn : s.aboutAr,
          stage: patch.stage ?? s.stage,
          website: patch.website !== undefined ? patch.website : s.website,
          fundraising: patch.fundraising !== undefined ? patch.fundraising : s.fundraising,
          raiseRound: patch.raiseRound !== undefined ? patch.raiseRound : s.raiseRound,
          raiseInstrument:
            patch.raiseInstrument !== undefined ? patch.raiseInstrument : s.raiseInstrument,
          tractionSummaryEn:
            patch.tractionSummaryEn !== undefined ? patch.tractionSummaryEn : s.tractionSummaryEn,
          tractionSummaryAr:
            patch.tractionSummaryEn !== undefined && !s.isSample
              ? patch.tractionSummaryEn
              : s.tractionSummaryAr,
          deckUrl: patch.deckUrl !== undefined ? patch.deckUrl : s.deckUrl,
          verificationDocNote:
            patch.verificationDocNote !== undefined
              ? patch.verificationDocNote
              : s.verificationDocNote,
        };
      })
    );
    const stName = startups.find((s) => s.id === startupId)?.nameEn ?? startupId;
    appendAudit("Founder", "Updated startup profile", stName);
  };

  const addStartupUpdate = (startupId: string, textEn: string, textAr?: string) => {
    const clean = textEn.trim();
    if (!clean) return;
    const upd = {
      id: `upd-${Date.now()}`,
      date: todayIso(),
      textEn: clean,
      textAr: textAr?.trim() || clean,
    };
    setStartups((prev) =>
      prev.map((s) => (s.id === startupId ? { ...s, updates: [upd, ...s.updates] } : s))
    );
    const stName = startups.find((s) => s.id === startupId)?.nameEn ?? startupId;
    appendAudit("Founder", "Posted traction milestone", stName);
  };

  const addStartupMember = (startupId: string, member: StartupMember) => {
    if (!member.name.trim()) return;
    setStartups((prev) =>
      prev.map((s) => (s.id === startupId ? { ...s, members: [...s.members, member] } : s))
    );
    const stName = startups.find((s) => s.id === startupId)?.nameEn ?? startupId;
    appendAudit("Founder", "Added team member", `${stName}: ${member.name}`);
  };

  const removeStartupMember = (startupId: string, memberName: string) => {
    setStartups((prev) =>
      prev.map((s) =>
        s.id === startupId
          ? { ...s, members: s.members.filter((m) => m.name !== memberName) }
          : s
      )
    );
  };

  const applyToOpportunity: EcosystemContextValue["applyToOpportunity"] = (payload) => {
    const rec: ApplicationRecord = {
      id: `app-${Date.now()}`,
      ...payload,
      createdAt: todayIso(),
    };
    setApplications((prev) => [rec, ...prev]);
    const oppTitle =
      opportunities.find((o) => o.id === payload.opportunityId)?.titleEn ?? payload.opportunityId;
    queueMessage(
      "email",
      payload.applicantEmail,
      `Application received: ${oppTitle}`,
      "Your application has been forwarded to the posting organization."
    );
    appendAudit(payload.applicantName, "Submitted opportunity application", oppTitle);
  };

  const submitOpportunity: EcosystemContextValue["submitOpportunity"] = (payload) => {
    const rec: Opportunity = {
      id: `opp-${Date.now()}`,
      titleEn: payload.titleEn,
      titleAr: payload.titleAr || payload.titleEn,
      orgName: payload.orgName,
      category: payload.category,
      city: payload.city,
      stage: payload.stage,
      deadline: payload.deadline,
      applyMode: "native",
      applyUrl: "",
      descriptionEn: payload.descriptionEn,
      descriptionAr: payload.descriptionEn,
      status: "pending",
      isSample: false,
    };
    setOpportunities((prev) => [rec, ...prev]);
    appendAudit(payload.orgName, "Submitted opportunity for moderation", payload.titleEn);
  };

  const publishOpportunity = (oppId: string) => {
    setOpportunities((prev) =>
      prev.map((o) => (o.id === oppId ? { ...o, status: "published" } : o))
    );
    const opp = opportunities.find((o) => o.id === oppId);
    if (opp) appendAudit("Admin Lead", "Published moderated opportunity", opp.titleEn);
  };

  const submitStartup: EcosystemContextValue["submitStartup"] = (payload) => {
    const slug = payload.nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const st: Startup = {
      id: `st-${Date.now()}`,
      slug: `${slug || "startup"}-${Date.now().toString().slice(-3)}`,
      nameEn: payload.nameEn,
      nameAr: payload.nameAr || payload.nameEn,
      taglineEn: payload.taglineEn,
      taglineAr: payload.taglineAr || payload.taglineEn,
      aboutEn: payload.aboutEn,
      aboutAr: payload.aboutEn,
      sector: payload.sector,
      city: payload.city,
      stage: payload.stage,
      teamSize: payload.teamSize,
      model: payload.model,
      foundedYear: 2026,
      website: payload.website,
      brandColor: "#FF5A1F",
      verification: "pending",
      featured: false,
      fundraising: payload.fundraising ?? null,
      raiseRound: payload.fundraising === "raising" ? (payload.raiseRound ?? null) : null,
      raiseInstrument: payload.fundraising === "raising" ? (payload.raiseInstrument ?? null) : null,
      verificationDocNote: payload.verificationDocNote || undefined,
      programAffiliation: null,
      isSample: false,
      verificationNotes: {
        registrationChecked: false,
        activePresence: true,
        coreFieldsComplete: Boolean(payload.nameEn && payload.taglineEn && payload.aboutEn),
      },
      members: [
        { name: payload.founderName, roleEn: "Founder", roleAr: "المؤسس" },
      ],
      updates: [],
    };
    setStartups((prev) => [st, ...prev]);
    appendAudit(payload.founderName, "Submitted startup profile", payload.nameEn);
    return st;
  };

  const verifyStartup = (startupId: string) => {
    setStartups((prev) =>
      prev.map((s) =>
        s.id === startupId
          ? {
              ...s,
              verification: "verified",
              verificationNotes: {
                registrationChecked: true,
                activePresence: true,
                coreFieldsComplete: true,
              },
            }
          : s
      )
    );
    const st = startups.find((s) => s.id === startupId);
    if (st) appendAudit("Admin Lead", "Granted Mixlat Verified status", st.nameEn);
  };

  const submitPartnerInquiry: EcosystemContextValue["submitPartnerInquiry"] = (payload) => {
    const rec: PartnerInquiry = {
      id: `inq-${Date.now()}`,
      ...payload,
      status: "new",
      createdAt: todayIso(),
    };
    setInquiries((prev) => [rec, ...prev]);
    queueMessage(
      "email",
      payload.email,
      "Mixlat partnership inquiry received",
      `Thank you ${payload.contactName} — our partnerships team will respond within 2 business days.`
    );
    appendAudit(payload.orgName, "Submitted partnership inquiry", payload.kind);
  };

  // Plan §19: sample records are deleted before launch, never relabelled as real.
  const deleteSampleData = () => {
    const sampleEvents = new Set(events.filter((e) => e.isSample).map((e) => e.id));
    setStartups((prev) => prev.filter((s) => !s.isSample));
    setEvents((prev) => prev.filter((e) => !e.isSample));
    setOpportunities((prev) => prev.filter((o) => !o.isSample));
    setTickets((prev) => prev.filter((tk) => !sampleEvents.has(tk.eventId)));
    appendAudit("Admin Lead", "Deleted all sample data", "Startups, events, opportunities");
  };

  // Right to erasure: removes this visitor's personal records kept in the browser.
  const eraseMyData = () => {
    setTickets([]);
    setIntros([]);
    setMentorshipRequests([]);
    setReadinessChecked([]);
    setDeckLinks([]);
    setWatchlistIds([]);
    setInvestorProfileState({ vetted: false, name: "", org: "", email: "" });
    setApplications([]);
    setInquiries([]);
    setOutbox([]);
    appendAudit("Member", "Erased personal data", "This browser");
  };

  return (
    <EcosystemContext.Provider
      value={{
        lang,
        activeTab,
        startups,
        events,
        opportunities,
        partners,
        mentors,
        mediaEpisodes,
        tickets,
        intros,
        mentorshipRequests,
        readinessChecked,
        deckLinks,
        watchlistIds,
        investorProfile,
        applications,
        inquiries,
        outbox,
        auditLog,
        setLang,
        toggleLang,
        setActiveTab,
        workspaceSubTab,
        setWorkspaceSubTab,
        directoryQuery,
        setDirectoryQuery,
        directoryCityFilter,
        setDirectoryCityFilter,
        directorySectorFilter,
        setDirectorySectorFilter,
        oppCategoryFilter,
        setOppCategoryFilter,
        oppWindowFilter,
        setOppWindowFilter,
        registerForEvent,
        checkInTicket,
        checkInByCode,
        submitIntroRequest,
        decideIntroRequest,
        requestMentorship,
        updateMentorshipStatus,
        toggleReadinessItem,
        createWatermarkedDeckLink,
        revokeWatermarkedDeckLink,
        toggleWatchlist,
        setInvestorProfile,
        updateStartup,
        addStartupUpdate,
        addStartupMember,
        removeStartupMember,
        applyToOpportunity,
        submitOpportunity,
        publishOpportunity,
        submitStartup,
        verifyStartup,
        submitPartnerInquiry,
        deleteSampleData,
        eraseMyData,
      }}
    >
      {children}
    </EcosystemContext.Provider>
  );
}

export function useEcosystem() {
  const ctx = useContext(EcosystemContext);
  if (!ctx) throw new Error("useEcosystem must be used inside EcosystemProvider");
  return ctx;
}
