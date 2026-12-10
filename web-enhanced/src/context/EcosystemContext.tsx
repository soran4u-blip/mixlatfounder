import React, { createContext, useContext, useEffect, useState } from "react";
import {
  SEED_AUDIT,
  SEED_EVENTS,
  SEED_INTROS,
  SEED_OPPORTUNITIES,
  SEED_PARTNERS,
  SEED_STARTUPS,
} from "../data/seed";
import type {
  ApplicationRecord,
  AuditEntry,
  EventItem,
  IntroRequest,
  Locale,
  Opportunity,
  Partner,
  PartnerInquiry,
  RouteTab,
  Startup,
  TicketRegistration,
} from "../types/mixlat";

interface EcosystemState {
  lang: Locale;
  activeTab: RouteTab;
  startups: Startup[];
  events: EventItem[];
  opportunities: Opportunity[];
  partners: Partner[];
  tickets: TicketRegistration[];
  intros: IntroRequest[];
  applications: ApplicationRecord[];
  inquiries: PartnerInquiry[];
  auditLog: AuditEntry[];
}

interface EcosystemContextValue extends EcosystemState {
  setLang: (lang: Locale) => void;
  toggleLang: () => void;
  setActiveTab: (tab: RouteTab) => void;
  directoryCityFilter: string;
  setDirectoryCityFilter: (city: string) => void;
  registerForEvent: (eventId: string, name: string, email: string) => TicketRegistration;
  checkInTicket: (ticketId: string) => void;
  submitIntroRequest: (payload: {
    startupId: string;
    requesterName: string;
    requesterOrg: string;
    requesterEmail: string;
    note: string;
  }) => void;
  decideIntroRequest: (introId: string, decision: "accepted" | "declined") => void;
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
  }) => Startup;
  verifyStartup: (startupId: string) => void;
  submitPartnerInquiry: (payload: {
    orgName: string;
    contactName: string;
    email: string;
    kind: string;
    message: string;
  }) => void;
}

const STORAGE_KEY = "mixlat_ecosystem_v1";

const EcosystemContext = createContext<EcosystemContextValue | null>(null);

function loadPersisted(): Partial<EcosystemState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<EcosystemState>;
  } catch {
    return {};
  }
}

export function EcosystemProvider({ children }: { children: React.ReactNode }) {
  const initial = typeof window !== "undefined" ? loadPersisted() : {};

  const [lang, setLangState] = useState<Locale>(initial.lang === "ar" ? "ar" : "en");
  const [activeTab, setActiveTab] = useState<RouteTab>("home");
  const [directoryCityFilter, setDirectoryCityFilter] = useState<string>("all");

  const [startups, setStartups] = useState<Startup[]>(
    initial.startups?.length ? initial.startups : SEED_STARTUPS
  );
  const [events, setEvents] = useState<EventItem[]>(
    initial.events?.length ? initial.events : SEED_EVENTS
  );
  const [opportunities, setOpportunities] = useState<Opportunity[]>(
    initial.opportunities?.length ? initial.opportunities : SEED_OPPORTUNITIES
  );
  const [partners] = useState<Partner[]>(SEED_PARTNERS);
  const [tickets, setTickets] = useState<TicketRegistration[]>(initial.tickets ?? []);
  const [intros, setIntros] = useState<IntroRequest[]>(
    initial.intros?.length ? initial.intros : SEED_INTROS
  );
  const [applications, setApplications] = useState<ApplicationRecord[]>(initial.applications ?? []);
  const [inquiries, setInquiries] = useState<PartnerInquiry[]>(initial.inquiries ?? []);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(
    initial.auditLog?.length ? initial.auditLog : SEED_AUDIT
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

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
          applications,
          inquiries,
          auditLog,
        })
      );
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [lang, startups, events, opportunities, tickets, intros, applications, inquiries, auditLog]);

  const appendAudit = (actor: string, action: string, target: string) => {
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
    setAuditLog((prev) => [
      { id: `aud-${Date.now()}`, timestamp: stamp, actor, action, target },
      ...prev,
    ]);
  };

  const setLang = (next: Locale) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === "en" ? "ar" : "en"));

  const registerForEvent = (eventId: string, name: string, email: string): TicketRegistration => {
    const code = `MX-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(
      100 + Math.random() * 900
    )}`;
    const ticket: TicketRegistration = {
      id: `tkt-${Date.now()}`,
      eventId,
      code,
      attendeeName: name,
      attendeeEmail: email,
      createdAt: new Date().toISOString().slice(0, 10),
      checkedIn: false,
    };
    setTickets((prev) => [ticket, ...prev]);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId ? { ...ev, registered: Math.min(ev.capacity, ev.registered + 1) } : ev
      )
    );
    const evTitle = events.find((e) => e.id === eventId)?.titleEn ?? eventId;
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

  const submitIntroRequest: EcosystemContextValue["submitIntroRequest"] = (payload) => {
    const record: IntroRequest = {
      id: `int-${Date.now()}`,
      ...payload,
      status: "pending_founder",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setIntros((prev) => [record, ...prev]);
    const stName = startups.find((s) => s.id === payload.startupId)?.nameEn ?? payload.startupId;
    appendAudit(payload.requesterName, "Requested double-opt-in intro", stName);
  };

  const decideIntroRequest = (introId: string, decision: "accepted" | "declined") => {
    setIntros((prev) =>
      prev.map((item) => (item.id === introId ? { ...item, status: decision } : item))
    );
    const item = intros.find((i) => i.id === introId);
    if (item) {
      appendAudit(
        "Founder",
        decision === "accepted" ? "Accepted warm intro (contact shared)" : "Declined warm intro",
        item.requesterOrg
      );
    }
  };

  const applyToOpportunity: EcosystemContextValue["applyToOpportunity"] = (payload) => {
    const rec: ApplicationRecord = {
      id: `app-${Date.now()}`,
      ...payload,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setApplications((prev) => [rec, ...prev]);
    const oppTitle =
      opportunities.find((o) => o.id === payload.opportunityId)?.titleEn ?? payload.opportunityId;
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
      fundraising: null,
      programAffiliation: null,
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
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setInquiries((prev) => [rec, ...prev]);
    appendAudit(payload.orgName, "Submitted partnership inquiry", payload.kind);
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
        tickets,
        intros,
        applications,
        inquiries,
        auditLog,
        setLang,
        toggleLang,
        setActiveTab,
        directoryCityFilter,
        setDirectoryCityFilter,
        registerForEvent,
        checkInTicket,
        submitIntroRequest,
        decideIntroRequest,
        applyToOpportunity,
        submitOpportunity,
        publishOpportunity,
        submitStartup,
        verifyStartup,
        submitPartnerInquiry,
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
