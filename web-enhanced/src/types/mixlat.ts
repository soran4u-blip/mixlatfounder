export type Locale = "en" | "ar";

export type RouteTab =
  | "home"
  | "startups"
  | "events"
  | "opportunities"
  | "partners"
  | "about"
  | "workspace";

export type VerificationStatus = "verified" | "pending" | "self_reported" | "rejected";

export interface StartupMember {
  name: string;
  roleEn: string;
  roleAr: string;
}

export interface StartupUpdate {
  id: string;
  date: string;
  textEn: string;
  textAr: string;
}

export interface Startup {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  taglineEn: string;
  taglineAr: string;
  aboutEn: string;
  aboutAr: string;
  sector: string;
  city: string;
  stage: string;
  teamSize: string;
  model: string;
  foundedYear: number;
  website: string;
  brandColor: string;
  verification: VerificationStatus;
  featured: boolean;
  fundraising: "raising" | null;
  programAffiliation: string | null;
  verificationNotes: {
    registrationChecked: boolean;
    activePresence: boolean;
    coreFieldsComplete: boolean;
  };
  members: StartupMember[];
  updates: StartupUpdate[];
}

export interface EventAgendaItem {
  time: string;
  en: string;
  ar: string;
}

export interface EventSpeaker {
  name: string;
  role: string;
}

export interface EventItem {
  id: string;
  slug: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  type: "meetup" | "workshop" | "conference" | "talk";
  format: "in_person" | "online" | "hybrid";
  city: string;
  venueEn: string;
  venueAr: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  registered: number;
  coverImage?: string;
  agenda: EventAgendaItem[];
  speakers: EventSpeaker[];
}

export interface Opportunity {
  id: string;
  titleEn: string;
  titleAr: string;
  orgName: string;
  startupSlug?: string;
  category: "job" | "grant" | "accelerator" | "competition" | "tender" | "call";
  city: string;
  stage: string;
  deadline: string;
  applyMode: "native" | "external";
  applyUrl: string;
  descriptionEn: string;
  descriptionAr: string;
  status: "published" | "pending";
}

export interface Partner {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  kind: string;
  city: string;
  summaryEn: string;
  summaryAr: string;
  consentSigned: boolean;
  brandColor: string;
}

export interface TicketRegistration {
  id: string;
  eventId: string;
  code: string;
  attendeeName: string;
  attendeeEmail: string;
  createdAt: string;
  checkedIn: boolean;
}

export interface IntroRequest {
  id: string;
  startupId: string;
  requesterName: string;
  requesterOrg: string;
  requesterEmail: string;
  note: string;
  status: "pending_founder" | "accepted" | "declined";
  createdAt: string;
}

export interface ApplicationRecord {
  id: string;
  opportunityId: string;
  applicantName: string;
  applicantEmail: string;
  portfolioUrl: string;
  pitch: string;
  createdAt: string;
}

export interface PartnerInquiry {
  id: string;
  orgName: string;
  contactName: string;
  email: string;
  kind: string;
  message: string;
  status: "new" | "reviewed";
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
}
