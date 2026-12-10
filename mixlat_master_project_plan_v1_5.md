# MIXLAT — Master Project Plan

**Version:** 1.5

**Date:** December 2026

**Supersedes:** v1.4

**Project Vision:** Build Mixlat into Iraq's leading entrepreneurship, innovation, business networking, and opportunity ecosystem.

## Document Control & Key Updates (v1.4 → v1.5)

* **Regulatory Landscape Added:** New §20.1 covering CMC Digital Platforms Framework licensing (2025), the draft Personal Data Protection and Cybercrime laws, the now-separate Kurdistan trademark filing, cloud/hosting rules, and CBI e-payment regulation. CMC clearance is now a launch gate (§6, §19, §20).

* **Internal Consistency Fixes:** Aligned the seeding gate to the §19 80% rule; moved the internal security audit to Gate 5→6 and the pen-test to the Launch Gate; corrected KPI baselines (members, events); unified the *Mixlat Verified* definition (§3, §4.3).

* **Team Gaps Closed:** Technical Lead brought in at 0.5 FTE for Phases 0–1; Marketplace Auditor role added; Content Lead raised to 1.0 FTE for Phases 4–6 seeding (§10).

* **Market Reality:** Added 2026 funding-decline context to Ventures and revenue planning, new risks (CMC delay, content liability, regional conflict, thin investor market, directory competitors), named directory competitors in §21, and a launch-partner long-list in §13.

* **Payments & Messaging:** Added CBI-licensed aggregator and cash-at-door assumptions, and WhatsApp per-message cost budgeting (§7.1).

* **Timelines Removed:** Week, day, and month schedules replaced by phase sequence and exit gates. Phases run in order and advance only when their gate is passed (§6); legal milestones are ordered by phase (§20).

> **Verification note:** v1.5 regulatory and market facts come from secondary sources (law-firm notes, trade newsletters, news, data trackers) as of December 2026. Iraqi counsel must confirm every §20.1 item before it is relied upon. Sources are listed in Appendix A.

### Previous Updates (v1.3 → v1.4)

* **Ecosystem Positioning & Collaboration:** Clarified how Mixlat complements—rather than duplicates—existing Iraqi hubs, incubators, accelerators, and funds by serving as a bilingual discovery, event, media, and opportunity connective layer (§2, §9, §21).

* **Verification & Neutrality Standards:** Defined concrete verification criteria for *Mixlat Verified* profiles and added neutrality/conflict-of-interest rules for introductions and featured listings (§3, §4.3, §4.5).

* **IQD / USD & Local Infrastructure Clarity:** Addressed Iraqi Dinar (IQD) vs. USD pricing/settlement for local gateways (ZainCash, FIB, FastPay, Qi Card) and WhatsApp/SMS OTP deliverability across Iraqi carriers (§7.1, §8.1).

* **Iraq Trademark & Privacy Nuances:** Refined dual-registry trademark notes (Federal Registrar in Baghdad vs. KRI MOTI in Erbil) and data-protection practices tailored to Iraq's legal landscape (§17, §20).

## 1. Executive Summary

Mixlat is an umbrella brand and bilingual digital platform connecting founders, startups, investors, corporations, institutions, mentors, NGOs, and communities across Iraq.

It is structured across three connected layers:

1. **Brand** — Mixlat as the single master identity.

2. **Platform** — A bilingual (Arabic/English) digital destination for discovery, verified profiles, events, opportunities, and collaboration.

3. **Operations** — Flagship programs, events, media, corporate partnerships, and, in later phases, physical spaces.

> **Critical Mandate:** The existing Mixlat marketplace must be preserved and audited before any integration decision is made. Do not rebuild, migrate, or replace it without first assessing its technology, data, active users, SEO equity, and commercial liabilities.

* **English Positioning:** Iraq's Entrepreneurship & Innovation Ecosystem

* **English Tagline:** *Ideas Meet Opportunity.*

* **Arabic Positioning:** منظومة ريادة الأعمال والابتكار في العراق

* **Arabic Tagline:** *حيث تلتقي الأفكار بالفرص.*

### 1.1 Positioning Statement

> **For** early-stage Iraqi founders and the institutions that support them, **Mixlat** is the bilingual platform that turns visibility into opportunity — **because** it connects verified startup profiles, real events, and vetted opportunities in one trusted place, unlike fragmented social media groups and informal networks.

### 1.2 Hard Boundaries (What Mixlat Is Not)

* **Not** an investment fund, fund manager, broker-dealer, or licensed financial service.

* **Not** a registered NGO or charitable foundation (unless separately incorporated and licensed).

* **Not** a generic job board clone.

* **Not** an open, unmoderated general-purpose social network.

* **Not** a replacement for the existing marketplace without an evidence-based audit.

*These boundaries are non-negotiable rules for product, content, and partnership teams. See §20.*

## 2. Brand and Ecosystem Architecture

Mixlat operates as **one master brand** with multiple initiatives. These verticals are functional pillars and do not require separate legal entities or standalone applications at launch. Mixlat is designed to **partner with** existing Iraqi hubs, incubators, accelerators, universities, and funds—amplifying their opportunities, events, and cohorts rather than competing with them.

| Vertical | Strategic Purpose | Launch Phase | 
| ----- | ----- | ----- | 
| **Mixlat Community** | Founder community, membership, networking, and peer engagement | MVP (Release 1) | 
| **Mixlat Events** | Conferences, seminars, meetups, workshops, and exhibitions | MVP (Release 1) | 
| **Mixlat Opportunities** | Jobs, grants, accelerators, competitions, programs, and calls | MVP (Release 1) | 
| **Mixlat Partners** | Corporate partnerships, business matchmaking, and strategic collaborations | MVP (Release 1) | 
| **Mixlat Media** | Founder stories, interviews, podcasts, business content, and shows | Phase 4 | 
| **Mixlat Academy** | Entrepreneurship education, training, mentoring, and learning resources | Phase 4 | 
| **Mixlat Ventures** | Startup support, investment-readiness, and (subject to legal approvals) deal-flow facilitation | Phase 5 | 
| **Mixlat Impact** | Social initiatives, community development, and NGO collaborations | Phase 5+ | 
| **Mixlat Marketplace** | Existing commercial marketplace and related services | Post-Audit (§17) | 
| **Mixlat House** | Future physical hub, coworking, meeting rooms, and event space | Post-Launch (later stage) | 

### Brand Principles

* Use the same Mixlat name in Arabic and English; transliterate consistently as **ميكسلات**.

* Maintain one coherent visual identity and bilingual design system.

* Give each vertical a consistent descriptor and visual badge rather than separate logos.

* Validate trademark, company name, domain, and social-handle availability across both Federal Iraq and the Kurdistan Region before major brand investment.

## 3. Target Audiences and User Roles

The platform uses **role-based and organization-based access control (RBAC/OBAC)**. A single user account may hold multiple roles simultaneously (e.g., a Founder who is also a Mentor and an Event Organizer).

| User Type | Core Capabilities | Verification Standard | 
| ----- | ----- | ----- | 
| **Visitor** | Browse public content, directories, events, and opportunities | Unauthenticated | 
| **Member** | Create a personal profile, register for events, bookmark opportunities | Email/Phone Verified | 
| **Founder** | Manage personal founder profile, link to startup(s), apply to programs | Identity/Link Verified | 
| **Startup** | Maintain public/private organization profile, publish updates and roles | *Mixlat Verified* criteria (§4.3) | 
| **Investor** | Define investment thesis/interests, request warm intros to startups | Strict Manual Vetting | 
| **Corporate Partner** | Publish opportunities, submit partnership requests, sponsor programs | Contract / Admin Verified | 
| **Mentor** | List domain expertise, manage availability, receive mentorship requests | Admin Vetted | 
| **Organization / NGO** | Publish ecosystem initiatives, grants, and collaborative programs | Admin Vetted | 
| **Event Organizer** | Create/manage events, track registrations, run QR check-ins, export lists | Role-Assigned | 
| **Content Editor** | Draft, translate, and publish approved articles, stories, and media | Internal Staff / Contractor | 
| **Administrator** | Manage users, roles, approvals, moderation, audit logs, and system settings | Internal Core Team | 

> **Privacy & Neutrality Rules:** Private founder metrics (e.g., revenue, deck links) and investor contact details must **never** be exposed via public APIs or shared without explicit, logged double-opt-in consent. Warm introductions and featured placements must follow transparent criteria without pay-to-play bias in *Mixlat Verified* status.

## 4. Product Scope and Modules

### 4.1 Public Website

* Bilingual homepage and global navigation (`/ar` and `/en`)

* About Mixlat, ecosystem overview, and governance transparency

* Initiative landing pages (Events, Opportunities, Partners, Media, Academy, Ventures)

* Featured startups, founders, upcoming events, and active opportunities

* News, stories, and media hub

* Partner showcase (strictly requiring signed logo consent)

* Contact and general inquiry forms with spam protection

* Full bilingual SEO metadata, OpenGraph social sharing cards, and WCAG 2.1 AA responsive layouts

### 4.2 Identity, Accounts, and Profiles

* Email magic-link and password authentication, with optional WhatsApp/SMS OTP

* Account verification, password reset, and session management

* Granular profile visibility settings (Public, Members-Only, Private)

* Multi-role support under one unified user ID

* Organization profiles with team member invitations and role delegation

* Admin approval queues and moderation workflows

* Explicit consent tracking, data export, and self-service account deletion (Right to Erasure) — built to a GDPR-equivalent standard by design, in anticipation of Iraq's draft Personal Data Protection Law (§20)

### 4.3 Founder and Startup Directory

* Rich founder profiles and startup organization pages

* Standardized taxonomy: Industry sector, Governorate/City, Stage, Team Size, and Business Model

* Faceted search, filtering, and curated "Featured" badges

* Verification badge system distinguishing *Self-Reported* vs. *Mixlat Verified* profiles (*Mixlat Verified* requires basic identity/existence check, active presence or program/partner affiliation, and completed core profile fields). This is the single definition of *Mixlat Verified* used across the plan (§3, §8.2, §19).

* Existence check uses official sources where available: company registration via the Ministry of Trade's online Companies Registration platform (Federal Iraq, launched 2026) or the KRI equivalent; unregistered early-stage teams may qualify via documented program/partner affiliation instead.

* Field-level public/private controls (e.g., keeping fundraising status visible only to vetted investors)

### 4.4 Events

* Event listings categorized by type (Meetup, Workshop, Conference, Talk), location (In-person/Online/Hybrid), and date

* Event detail pages with speaker profiles, agenda, and capacity indicators

* One-click registration for logged-in members; streamlined guest registration

* Automated confirmation and reminder notifications (Email + WhatsApp Business API)

* QR-code ticket generation, mobile check-in scanner, and attendance logging

* Organizer dashboard with attendee CSV export

* *Deferred to Phase 5:* Paid ticketing (contingent on local Iraqi payment gateway integration and tax/legal clearance)

### 4.5 Partnerships

* Corporate and institutional partner directory pages

* Structured partnership inquiry forms (Sponsorship, Talent, Innovation Challenge, Ecosystem Support)

* Admin-managed matching and warm-introduction workflow with status tracking

* Double-opt-in consent gate before revealing founder/partner contact details

### 4.6 Opportunities

* Categorized listings: Startup Jobs, Grants, Accelerators, Competitions, Tenders, and Calls for Applications

* Filtering by category, city, eligibility stage, and closing deadline

* Partner submission portal with mandatory Admin moderation before publishing

* External application redirects or lightweight native platform application forms

* Automated expiration and archiving of closed opportunities

### 4.7 Academy and Mentorship *(Phase 4)*

* Curated bilingual learning resources, toolkits, and workshop archives

* Mentor directory filtered by functional expertise (Finance, Legal, Tech, Growth, Operations)

* Structured mentorship request workflow with clear limits (e.g., max 2 active requests per founder)

* Session completion tracking and feedback collection

### 4.8 Media *(Phase 4)*

* Founder interviews, ecosystem reports, and *The Mixlat Show* episodes

* Rich-text articles, embedded audio podcasts, and YouTube/Vimeo video integrations

* Bilingual publishing workflow with mandatory Arabic/English pairing or subtitling

* Explicit **"Sponsored / Branded Content"** labeling for all paid placements

### 4.9 Ventures *(Phase 5)*

* Investment-readiness self-assessment checklists and educational guides

* Program application and cohort screening workflows (e.g., *Mixlat Startup Challenge*)

* Structured investor interest expression and admin-mediated introductions

* Watermarked/expiring document links for confidential pitch materials

* **Strict Regulatory Firewall:** Zero fund custody, zero public solicitation of securities, and zero transaction execution on the platform.

* **Market reality check:** Iraqi startup funding fell sharply in 2026 (trackers report roughly a 90% drop vs. 2025, with very few equity rounds). Expect a small pool of active investors at launch; prioritize investment-*readiness* content and partner programs (e.g., accelerators, venture studios, development-finance initiatives) over investor-matching features.

### 4.10 Marketplace *(Post-Audit Decision)*

* Complete full technical, financial, and legal audit in Phase 0 before writing integration code.

* Preserve existing operations, URLs, and customer data.

* Define explicit SLA ownership for customer support, disputes, refunds, and merchant moderation.

* Follow the §17 Decision Matrix strictly.

### 4.11 Administration and Analytics

* Granular RBAC management

* Verification and moderation queues (Startups, Founders, Opportunities, Events)

* CMS for static pages, announcements, and media

* Immutable audit logs for sensitive admin actions (approvals, role changes, PII exports)

* Operational analytics dashboard (signups, profile completion, event conversion, search queries)

## 5. MVP — Release 1 Scope

The first public release focuses exclusively on **six core modules**:

1. **Public Bilingual Website** (Arabic RTL + English LTR)

2. **Identity, Accounts & Multi-Role Profiles**

3. **Verified Founder & Startup Directory**

4. **Events & QR Attendance Management**

5. **Opportunities Directory & Partnership Inquiries**

6. **Admin Moderation & Analytics Console**

> **Explicitly Deferred from MVP:** Advanced community forums/chat, full LMS/courses, automated mentorship calendar syncing, investment transaction tools, physical space booking, paid event ticketing, and any structural changes to the existing marketplace.

## 6. Development Roadmap — Phase Sequence

The roadmap is defined by **sequence, not dates**. Phases run in the order below, with parallel tracks for Product/Design, Engineering, and Ecosystem Operations inside each phase. A phase advances only when its exit gate is passed. If delivery slips, apply the Scope-Cut Ladder first; the Product Manager approves any change to sequence or scope (§18).

### Scope-Cut Ladder (Apply in exact order if delivery slips)

1. Mentorship request workflow (Phase 4)

2. Lightweight community engagement features (Phase 4)

3. Academy resource pages (Phase 4)

4. Ventures information portal (Phase 5)

5. Sponsorship self-service management (Phase 5)

**Protected Core (Never Cut):** Bilingual RTL/LTR quality, authentication/security, founder/startup directory, events module, and admin moderation.

| Phase | Core Objectives | Key Deliverable | Exit Gate | 
| ----- | ----- | ----- | ----- | 
| **Phase 0: Strategy & Discovery** | Finalize positioning, legal boundaries, PRD, sitemap; execute full technical/legal audit of existing marketplace; engage Iraqi legal counsel. | Approved PRD, Backlog, Marketplace Audit Report, Legal Retainer | **Gate 0→1:** PRD signed off; Marketplace audit complete; Legal counsel engaged; CMC classification requested from counsel. | 
| **Phase 1: Brand & Design System** | Finalize logo, bilingual typography, RTL/LTR component library, wireframes, and high-fidelity UI templates; conduct native-speaker UX review. | Brand Guidelines & Figma Bilingual Design System | **Gate 1→2:** Native Arabic/English UX review passed; Trademark searches clean in both Baghdad and Erbil; vertical names cleared by counsel. | 
| **Phase 2: Platform Foundation** | Repo/CI/CD setup; Auth & RBAC; Organization/Profile models; `/ar` & `/en` routing; CMS & Admin skeleton; Audit logging; Analytics setup. | Working Platform Foundation on Staging | **Gate 2→3:** Auth, roles, bilingual routing, and admin console functional on staging. | 
| **Phase 3: Core Ecosystem (MVP)** | Build Startup/Founder Directory, Events & QR check-in, Opportunities, Partnership workflows, Public profiles; run closed pilot (15–20 users). | Feature-Complete MVP & Closed Pilot Report | **Gate 3→4:** Core modules live; Pilot feedback resolved; Zero P0/P1 bugs. | 
| **Phase 4: Content & Engagement** | Build Media hub, Academy resources, basic Mentorship requests, WhatsApp reminders, and SEO enhancements; begin seeding content (§19). | Engagement & Media Modules + Seeded Content | **Gate 4→5:** Weekly content pipeline active; Arabic search quality validated. | 
| **Phase 5: Business Expansion** | Build Ventures info portal, Partner portal, Sponsorship tools, Marketplace integration (per §17), and optional paid ticketing (if cleared). | Commercial & Institutional Modules | **Gate 5→6 (Go/No-Go):** Internal security review & accessibility audit passed; §19 seeding ≥80% (else Invite-Only Beta per §19); CMC platform licensing/registration status confirmed (§20). | 
| **Phase 6: Launch & Optimization** | External penetration testing, final Arabic QA, partner onboarding, public launch event, live monitoring, and post-launch backlog prioritization. | Public Release v1.0 & Post-Launch Roadmap | **Launch Gate:** All critical/high pen-test findings fixed; Go/No-Go decision still valid. | 

## 7. Recommended Technical Architecture

Start with a **Modular Monolith** to maximize delivery speed and maintainability while preserving clean internal module boundaries for future extraction.

| Layer | Recommended Stack | Rationale | 
| ----- | ----- | ----- | 
| **Frontend** | Next.js (App Router) + TypeScript | SSR/SSG for strong bilingual SEO, fast load times on mobile networks | 
| **UI & Styling** | Tailwind CSS + shadcn/ui (RTL-configured) | Full logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`) for seamless RTL/LTR | 
| **Backend** | Modular Next.js API / Node.js services | Unified codebase, strict domain boundaries, `/api/v1/` versioned endpoints | 
| **Database** | PostgreSQL | Relational integrity, JSONB flexibility for dynamic profile fields | 
| **ORM** | Drizzle ORM or Prisma | End-to-end type safety and clean migration history | 
| **Authentication** | Auth.js (NextAuth) | Supports magic links, credentials, OAuth, and custom RBAC session claims | 
| **File Storage** | S3-Compatible Storage (e.g., AWS S3 / Cloudflare R2) | Signed URLs for private pitch decks, automated WebP image optimization | 
| **Search** | PostgreSQL FTS → Meilisearch / Typesense | *Note:* Test Arabic stemming in Phase 3; switch to Meilisearch if recall is poor | 
| **Notifications** | Resend/Postmark (Email) + WhatsApp Business API | High open rates in Iraq via WhatsApp; Email for formal records | 
| **Analytics** | Plausible or Umami (Self-hosted or EU Cloud) | Privacy-first, lightweight script size, zero invasive tracking | 
| **Infrastructure** | Docker + Managed Cloud / Linux VPS + CI/CD | Automated staging/prod pipelines, daily encrypted backups | 

### 7.1 Iraq-Specific Implementation Details

* **Low-Bandwidth Optimization:** Optimize all images (WebP/AVIF), enforce strict bundle budgets, and ensure fast rendering over 3G/4G mobile connections across Iraqi governorates.

* **Arabic Search Quality:** Standard PostgreSQL Arabic stemming often struggles with dialectal variations and hamza normalization (`أ / إ / آ / ا`). Budget time in Phase 3 to benchmark search; deploy **Meilisearch** or **Typesense** if precision falls below 85%.

* **Communications & Deliverability:** WhatsApp is the primary business communication channel in Iraq. Integrate an official WhatsApp Business API provider (including regional/Iraq-supported BSPs) for event QR tickets and reminders, with Email as primary account identity and SMS/OTP tested across major local carriers (Zain, Korek, Asiacell).

* **WhatsApp Cost Budgeting:** Meta bills per delivered template message by category (marketing, utility, authentication). From October 2026 Meta introduced a separate, higher *authentication-international* rate in some markets. Budget OTP and reminder volumes from Meta's official Iraq rate card, and prefer utility templates for reminders and email magic links over WhatsApp OTP where possible.

* **Payments & Currency:** Commercial/sponsorship figures in this plan use USD as a planning reference, while domestic Iraqi collections (if enabled in Phase 5) may settle in **IQD** or USD depending on contract/gateway. If paid events are enabled, integrate Iraq-compatible payment rails (e.g., ZainCash, FastPay, FIB, Qi Card, or local bank cards) only after confirming merchant settlement, FX/currency rules, and tax compliance under the Central Bank of Iraq's electronic payment regulations (2024). International gateways do not accept these local rails directly, so assume a **CBI-licensed local aggregator**. Qi Card has very wide reach (salary/pension cards), and **cash payment at the door** remains common and must be supported for paid events.

* **Backup & Disaster Recovery:** Automated daily database snapshots with point-in-time recovery (**RPO: 24h, RTO: 4h**). Quarterly restoration drills required.

* **Hosting Location:** Final cloud/VPS region is confirmed with counsel against the CMC cloud policy and 2026 data governance framework (§20.1) before Phase 2 infrastructure is provisioned.

* **Data Privacy & Security:** Strict separation of Dev, Staging (anonymized data only), and Production. Rate limiting on all public forms, malware scanning on file uploads, and WCAG 2.1 AA compliance on core flows.

## 8. Revenue and Sustainability Model

Mixlat separates **free community access** from **commercial B2B monetization** to preserve ecosystem trust while building financial sustainability.

### 8.1 Revenue Streams & Validation Gates

| Stream | Commercial Model | Target Price Point (Planning Ref.) | Validation Hypothesis & Gate | 
| ----- | ----- | ----- | ----- | 
| **Event Sponsorships** | Tiered sponsorship of flagship meetups & conferences | \$3,000 – $8,000 / event *(unvalidated — benchmark against 3+ real Iraqi event sponsorship deals in Phase 0 and adjust)* | **Pre-Launch (Phases 0–2):** Secure ≥2 signed LOIs from 10 corporate pitches. | 
| **Corporate Partnerships** | Annual innovation & talent ecosystem packages | \$2,500 – $6,000 / year | **Post-Launch:** Convert 5 pilot partners; target ≥60% renewal. | 
| **Paid Workshops / Tickets** | Specialized masterclasses and bootcamps | \$10 – $25 (or IQD equiv.) / ticket | **Launch (Phases 5–6):** Test paid ticketing on 2 workshops; require ≥40% attendance. | 
| **Sponsored Media** | Disclosed founder spotlights & podcast sponsorships | \$500 – $2,000 / episode | **Phase 4+:** Validate after reaching 5,000+ monthly active readers/viewers. | 
| **Academy Programs** | Executive training & corporate innovation cohorts | Custom B2B / Cohort fees | **Post-Launch:** Require ≥50 qualified waitlist signups before building curriculum. | 
| **Marketplace** | Listing fees or transaction commissions | TBD Post-Audit | **Post-Audit:** Dependent on §17 marketplace audit findings. | 

### 8.2 Revenue Guardrails

* Core member registration, basic startup profiles, and public opportunities remain **100% free**.

* Verification badges (`Mixlat Verified`) **cannot** be bought; they are earned strictly through due diligence.

* All sponsored articles, episodes, or featured placements must display clear disclosure tags.

## 9. Flagship Initiatives (Offline-to-Online Engine)

Launch recognizable programs early to generate real-world momentum and drive organic platform adoption, collaborating with local hubs, universities, and ecosystem partners where appropriate:

1. **The Mixlat Show** — High-production bilingual video/audio interviews with Iraqi founders, operators, and ecosystem builders.

2. **Mixlat Connect** — Curated founder and investor networking meetups rotating across Baghdad, Erbil, Basra, and Sulaymaniyah.

3. **Mixlat Talks** — Tactical workshops and masterclasses led by domain experts (legal, fundraising, product, growth).

4. **Mixlat Startup Challenge** — Structured pitch and readiness program with transparent judging criteria *(never promise direct capital unless held in escrow by a licensed partner)*.

## 10. Initial Team Structure

Keep the core team lean, front-loading UI/UX design and legal setup in Phases 0–1.

| Role | Core Responsibilities | Capacity & Timing | 
| ----- | ----- | ----- | 
| **Founder / Project Director** | Vision, governance, key corporate/institutional partnerships | 1.0 FTE (Ongoing) | 
| **Product Manager** | PRD, backlog prioritization, pilot coordination, QA sign-off | 0.5–1.0 FTE (Ongoing) | 
| **Technical Lead** | System architecture, code reviews, security, DevOps oversight; owns §15 technical deliverables (ERD, OpenAPI, security plan) and supports the marketplace audit | **0.5 FTE (Phase 0–1)**, 1.0 FTE (Phase 2+) | 
| **Marketplace Auditor** | Independent technical, financial, and legal-liability audit of the existing marketplace (§17) | External contract (Phase 0) | 
| **UI/UX Designer (Bilingual)** | Brand identity, RTL/LTR design system, interactive prototypes | **1.0 FTE (Phase 0–1)**, 0.25 FTE after | 
| **Full-Stack Developer(s)** | Frontend/backend module implementation and integrations | 1.5–2.0 FTE (Phase 2–6) | 
| **QA & Localization Reviewer** | Manual testing, Arabic copy/RTL verification, regression checks | 0.5 FTE (Phase 3+) | 
| **Community & Ops Manager** | Startup onboarding/verification, event execution, member support | 1.0 FTE (Phase 3+) | 
| **Partnerships & Events Lead** | Sponsor acquisition, institutional MOUs, event logistics | 0.5–1.0 FTE (Phase 1+) | 
| **Content & Media Lead** | *The Mixlat Show*, founder stories, editorial calendar, launch content seeding (§19) | 0.5 FTE (Phase 2–3), **1.0 FTE (Phases 4–6)** to hit seeding targets | 
| **Iraqi Legal Counsel** | Corporate structure, trademarks, data privacy, regulatory compliance | External Retainer (Phase 0+) | 

## 11. Initial Success Metrics (Post-Launch KPIs)

Baselines reflect mandatory pre-launch seeding targets (§19). The leadership team reviews a single operational dashboard every Monday.

| Metric | Launch Baseline (Seeded) | Post-Launch Target | Instrumentation | Leading Indicator | 
| ----- | ----- | ----- | ----- | ----- | 
| **Registered Members** | 110+ (60 seeded founders + ~50 pilot/early members) | **500** | Auth logs | Weekly net signups | 
| **Verified Startups** | 50 (Seeded) | **120** | Admin verification log | Weekly verification applications | 
| **Verified Founders** | 60 (Seeded) | **150** | Profile role logs | Profile completion rate (Target ≥75%) | 
| **Corporate / Inst. Partners** | 5–10 (Signed MOUs) | **15** | Partnership CRM | Active partner inquiries / month | 
| **Events Hosted** | 2 held pre-launch (plus 4–6 scheduled per §19) | **8** held | Events module | Events scheduled 30 days ahead | 
| **Total Event Registrations** | 80 | **400** | Registration logs | Registration-to-check-in show-up rate | 
| **Active Opportunities** | 25 (Seeded) | **60** (cumulative) | Opportunities module | Click-through / application rate | 
| **Published Founder Stories** | 6 (Seeded) | **24** | CMS publish logs | Stories in editing pipeline | 

## 12. Risks and Mitigation Matrix

| Risk | Likelihood | Impact | Mitigation Strategy | 
| ----- | ----- | ----- | ----- | 
| **Cold Start (Empty Platform)** | High | High | Enforce strict §19 seeding targets; convert launch to Invite-Only Beta if <80% are met at the Go/No-Go gate (§19). | 
| **Dual-Jurisdiction Legal Friction** | Medium | High | Retain counsel covering both Federal Iraq (Baghdad) & KRI (Erbil) IP/corporate law. | 
| **Arabic RTL & Search Quality Drift** | Medium | High | Native Arabic UX gates in Phase 1; Meilisearch fallback; retained Arabic QA editor. | 
| **Marketplace Legacy Liabilities** | Medium | High | Complete Phase 0 audit before touching code; isolate financial/refund liabilities. | 
| **Delivery Slippage** | High | Medium | Protect Phase 0–1; enforce §6 Scope-Cut Ladder; hold the §22 contingency reserve. | 
| **Payment & SMS/WhatsApp Bottlenecks** | Medium | Medium | Validate WhatsApp BSP in Phase 2; keep ticketing free/offline until gateways clear. | 
| **Key-Person Dependency** | High | High | Document all architecture/decisions in repo; maintain vetted contractor bench. | 
| **Partner Logo / Claim Misalignment** | Medium | Medium | Require signed written consent before displaying any partner logo or funding claim. | 
| **CMC Platform Licensing Delay** | Medium | High | Request CMC classification in Phase 0; use the <5,000-user startup exemption (with written approval) for pilot/beta if the licence is pending. | 
| **Content Liability (Draft Cybercrime Law)** | Medium | High | Counsel-approved moderation policy; pre-publication review for media; clear takedown process; avoid political content. | 
| **Regional Conflict / Macro Shock** | Medium | High | Prefer online/hybrid event formats with venue fallbacks; keep cash reserve; staged city rollout; monitor security advisories. | 
| **Thin Investor & Sponsor Market** | High | Medium | Validate sponsorship pricing early (§8.1); emphasize corporate/development partners over investors; defer investor features (§4.9). | 
| **Existing Directory Competitors** | Medium | Medium | Differentiate on verification, bilingual quality, and live events/opportunities (§21); offer data partnerships rather than competing on listing volume. | 

## 13. Phase 0 Kickoff — Execution Checklist

*Aligned strictly with Phase 0 Discovery & Audit objectives—no premature UI or production code.*

### Step 1: Governance, Scope & Legal Kickoff

* \[ \] Approve Mixlat v1.5 Positioning, Brand Architecture, and Hard Boundaries (§1.2).

* \[ \] Finalize MVP Release 1 scope and explicit exclusions (§5).

* \[ \] Shortlist and interview 3 Iraqi legal counsel firms (verifying Federal Iraq & KRI capability).

* \[ \] Verify ownership, renewal status, and DNS control of `mixlat.com` and key social handles.

### Step 2: Marketplace Audit & Product Definition

* \[ \] Define Marketplace Audit Scope of Work (tech stack, DB health, active users, revenue, legal liabilities) and assign Auditor.

* \[ \] Begin drafting the Product Requirements Document (PRD) and complete bilingual sitemap.

* \[ \] Map core user journeys (Visitor → Member → Verified Founder → Event Attendee → Partner).

* \[ \] Establish initial Corporate Sponsorship pitch deck to test Pre-Launch Revenue Hypothesis (§8.1).

### Step 3: Legal Engagement & Seeding Pipeline

* \[ \] Sign retainer with Iraqi Legal Counsel; initiate trademark searches for **Mixlat / ميكسلات** in both Baghdad and Erbil (separate KRI filing required, §20.1).

* \[ \] Ask counsel for a written CMC classification (licence / registration / notification / startup exemption) and a review of the *Mixlat Ventures* name.

* \[ \] Compile target list of 60 Iraqi startups/founders for pre-launch curation and verification.

* \[ \] Identify 10 prospective launch partners (accelerators, hubs, corporates, institutions). Starting long-list from 2026 research: The Station, Five One Invest, Netaj (and its *Nawat* venture studio), Orange Corners Baghdad, EQIQ, and the IFC *Scale Iraq* initiative.

* \[ \] **Kickoff Decision Gate:** Leadership review of initial discovery findings, legal workstream status, and audit progress to confirm Phase 1 kickoff.

## 14. Key Strategic Decisions Confirmed

| Area | Decision | 
| ----- | ----- | 
| **Master Brand** | MIXLAT / Mixlat / ميكسلات | 
| **Core Positioning** | Iraq's Entrepreneurship & Innovation Ecosystem | 
| **Primary Domain** | `mixlat.com` (with `/ar/` and `/en/` subpaths) | 
| **Languages** | Arabic (RTL) and English (LTR) — equal first-class parity | 
| **Initial Geographic Focus** | Baghdad, Erbil, Basra, and Sulaymaniyah (expanding nationwide) | 
| **Technical Architecture** | Modular Monolith (Next.js, TypeScript, PostgreSQL) | 
| **Operating Model** | Hybrid commercial & ecosystem-impact platform | 
| **Expansion Strategy** | Iraq-first depth before regional MENA expansion | 

## 15. Pre-Development Deliverables Package

Before writing substantial production code in Phase 2, the team must complete:

1. Approved Product Requirements Document (PRD)

2. Module-by-module Functional Specifications

3. PostgreSQL Database Schema & Entity-Relationship Diagram (ERD)

4. System Architecture & OpenAPI (`/api/v1/`) Specification

5. Full Bilingual Sitemap & User Journey Maps

6. Approved Figma Bilingual Design System (RTL & LTR)

7. Epics, User Stories, and Acceptance Criteria

8. Security, Privacy, Backup, and QA Testing Plan

9. Written Marketplace Audit Report & Integration Decision (§17)

## 16. Guiding Principles

* **Ecosystem First, Software Second:** Technology amplifies real-world trust, events, and relationships; it cannot replace them.

* **Bilingual Parity:** Arabic is never an afterthought or machine-translated mirror; design and write natively in both languages.

* **Trust Through Verification:** Curated, verified data beats high-volume unverified noise.

* **Evidence Over Assumptions:** Audit the marketplace before migrating; validate willingness to pay before building billing engines.

* **Strict Regulatory Discipline:** Never blur the lines between a community platform, an NGO, and a licensed financial institution.

## 17. Marketplace Audit — Decision Framework

Conducted during **Phase 0** by a designated technical/operational auditor. **Zero code changes** occur until the written report is signed off.

| Audit Finding | Mandatory Integration Path | 
| ----- | ----- | 
| **Active transactions & healthy revenue** | **Preserve & Link:** Keep marketplace standalone; integrate via shared SSO/Auth and cross-navigation only. | 
| **Active user base but low transaction volume** | **Gradual Unification:** Implement shared identity/profiles; migrate listings in Phase 5+ if strategic. | 
| **Technically fragile, insecure, or abandoned** | **Archive & Sunset:** Safely export/archive historical data; rebuild as a clean module only if demand is proven. | 
| **High SEO authority & inbound URL traffic** | **Protect Equity:** Maintain existing URLs or implement a strict 301 redirect map before any structural change. | 
| **Unresolved refunds, disputes, or tax liabilities** | **Quarantine:** Freeze integration until legal/financial ownership and liability are contractually resolved. | 

## 18. Governance and Decision Rights

| Decision Domain | Decision Owner (Approver) | Consulted | Informed | 
| ----- | ----- | ----- | ----- | 
| **Brand, Vision & Positioning** | Founder / Project Director | Product, Design | Entire Team | 
| **MVP Scope & Roadmap Changes** | Product Manager | Tech Lead, Founder | Entire Team | 
| **Marketplace Integration Path** | Founder + Tech Lead | Auditor, Legal Counsel | Partners | 
| **Corporate Partnerships & MOUs** | Founder / Project Director | Legal Counsel, Partnerships Lead | Product, Content | 
| **Editorial & Verification Standards** | Content Lead + Community Mgr | Product Manager | Entire Team | 
| **Third-Party Data Sharing / Privacy** | Founder + Legal Counsel | Tech Lead, Product | Affected Users | 
| **Regulatory & Licensing Boundaries** | Founder + Legal Counsel | External Specialist Counsel | Advisory Board | 

**Recommended Advisory Board:** Assemble a 4–5 person non-executive advisory board (1 experienced Iraqi founder, 1 regional VC/angel investor, 1 corporate executive, 1 legal/policy expert) meeting quarterly to bolster institutional trust.

## 19. Launch Content and Data Seeding Strategy

Mixlat will **not** launch with empty directories. The targets below serve as a strict **Go/No-Go Gate at the end of Phase 5** (before Phase 6 launch activities):

* **Verified Startups:** **50** curated, real Iraqi startups with complete profiles and founder sign-off.

* **Verified Founders:** **60+** founder profiles linked to active startups.

* **Upcoming Events:** **4–6** real scheduled events (e.g., *Mixlat Connect* in Baghdad & Erbil, *Mixlat Talks*) with confirmed venues and dates.

* **Active Opportunities:** **25+** vetted, live opportunities (jobs, grants, accelerators, competitions) sourced from real partners—zero dummy listings.

* **Published Media:** **6–8** high-quality bilingual founder stories or *The Mixlat Show* episodes ready at launch.

* **Launch Partners:** **5–10** confirmed institutional/corporate partners with signed logo-usage consent.

* **Regulatory Readiness (pass/fail, not counted in the 80%):** CMC licence/registration/notification or written exemption in hand; bilingual Terms, Privacy Policy, and moderation policy published.

> **Go/No-Go Rule:** If fewer than 80% of these seeding targets are met at the Go/No-Go gate, public launch must be converted into a **Private Invite-Only Beta** until thresholds are achieved. If Regulatory Readiness fails, launch is postponed regardless of seeding.

## 20. Legal and Regulatory Workstream

Regulatory compliance is an active Phase 0–6 workstream accounting for Iraq's dual administrative landscape (**Federal Iraq** and the **Kurdistan Region of Iraq**). Because Iraq does not yet have a single comprehensive omnibus data-protection statute akin to GDPR, Mixlat relies on explicit user consent, data minimization, contractual privacy/confidentiality terms, and compliance with applicable Iraqi commercial, constitutional, and cyber/penal rules.

### 20.1 Regulatory Landscape (as of December 2026 — confirm with counsel)

* **CMC Digital Platforms Framework (issued 17 Feb 2025):** The Communications and Media Commission's *Framework Regulations for Digital Platforms and Services* apply to local and international platforms serving users in Iraq. Depending on the provider, a **licence, registration, or notification** is required, and the CMC may require a local entity. Local startup platforms with **fewer than 5,000 users** may be conditionally exempt, but only with the CMC's **written approval**. The CMC's *Trusted Digital Platform* application asks for a commercial registration certificate, a named platform contact person, and **data-protection and content-moderation policies**. Enforcement is still untested.

* **Draft Personal Data Protection Law:** Still a draft (in preparation since 2021); it is modelled on GDPR concepts (consent, minimization, erasure rights, a national data protection authority) and is projected, not confirmed, to be finalized around end-2026. Mixlat builds to this standard now so that enactment requires no re-architecture.

* **Draft Cybercrime Law:** Received a first reading in 2026. Rights groups warn of vague offences (e.g., "misinformation", undermining national interests) with severe penalties. This creates liability risk for user-generated content, founder stories, and *The Mixlat Show*.

* **Trademarks — Kurdistan is now a separate filing:** 2026 reporting indicates that Federal (Baghdad) registrations can no longer be extended to the Kurdistan Region; protection in the KRI requires an **independent application in Erbil**. KRI registrations now run for 15 years.

* **Cloud & hosting:** The CMC's draft Cloud Computing Policy would require cloud providers serving Iraq to be licensed; a national data governance framework (public-sector data) and national data centres (Baghdad, Basra, Mosul) were announced in 2026. No binding private-sector data-localization rule was found, but counsel must confirm before the §7 hosting choice is final.

* **Electronic payments:** Regulated by the Central Bank of Iraq (CBI), including its 2024 electronic payment services regulation (see §7.1).

| Sequence | Legal Milestone | Owner | 
| ----- | ----- | ----- | 
| **1 · Phase 0** | Engage Iraqi legal counsel capable of advising on both Federal Iraq and KRI commercial law. | Founder | 
| **2 · Phase 0** | Counsel review of brand and vertical names (especially *Mixlat Ventures*) against financial-solicitation rules **before Phase 1 brand lock**. | Counsel + Founder | 
| **3 · Phase 0–1** | Conduct trademark searches and file for **Mixlat / ميكسلات** in **both** registries: the Federal Registrar (Baghdad) **and** a separate, independent application with the KRI trademark office (Erbil). Both filings are mandatory. | Founder + Counsel | 
| **4 · Phase 0–2** | Determine CMC status (licence / registration / notification / <5,000-user startup exemption); file the application or obtain written exemption; prepare the required data-protection and content-moderation policies. | Founder + Counsel + Tech Lead | 
| **5 · Phase 0–1** | Finalize corporate entity structure and commercial activity classifications. | Founder + Counsel | 
| **6 · Phase 1 (before Phase 2 infrastructure)** | Confirm hosting/cloud location is permissible under current CMC cloud policy and data governance rules. | Counsel + Tech Lead | 
| **7 · Phase 1–2** | Draft Bilingual Terms of Service, Privacy Policy, and Data Retention/Cross-Border Hosting Policy. | Counsel + Product | 
| **8 · Phase 1–2** | Create standardized Corporate Sponsorship, Partner MOU, and Media Release templates. | Counsel + Partnerships | 
| **9 · Phase 2** | Conduct formal regulatory review of *Mixlat Ventures* workflows to verify zero regulated financial activity. | Counsel | 
| **10 · Phase 3 (before Phase 4 publishing)** | Legal review of user-generated content rules and the editorial/moderation policy against the draft Cybercrime Law, **before** Phase 4 media publishing. | Counsel + Content Lead | 
| **Ongoing** | Periodic regulatory and compliance audit, including a **legislation watch** on the Personal Data Protection Law, Cybercrime Law, and CMC instruments (cloud, AI). | Founder + Counsel | 

### Non-Negotiable Compliance Guardrails

1. **No Financial Solicitation:** Never use terms like *"investment fund," "managed portfolio," "guaranteed returns,"* or *"securities offering"* in Mixlat materials.

2. **No Fund Custody:** Mixlat never holds, escrows, or routes investor capital or grant disbursements on behalf of third parties.

3. **No Unlicensed NGO Claims:** Do not represent Mixlat as a registered NGO or solicit charitable donations unless a separate, licensed NGO entity is established.

4. **Strict PII Consent:** Never sell, rent, or expose founder, member, or investor personal data without explicit, revocable user consent.

5. **No Launch Without CMC Clearance:** Public launch requires either the applicable CMC licence/registration/notification or the CMC's written startup exemption.

6. **Moderated Publishing:** No user-generated or editorial content is published without passing the counsel-approved moderation policy.

## 21. Competitive Landscape and Differentiation

| Alternative | Strengths | Gaps Addressed by Mixlat | 
| ----- | ----- | ----- | 
| **LinkedIn** | Global professional graph | Lacks Iraq-specific ecosystem curation, Arabic-first startup discovery, and local opportunity vetting. | 
| **Facebook / WhatsApp Groups** | High local reach and immediacy | Fragmented, noisy, unverified claims, zero structured search, and poor event/application tracking. | 
| **Local Accelerators / Hubs** | Deep support for cohort startups | Closed cohorts; not an open, nationwide public directory or continuous networking layer *(Mixlat partners with them)*. | 
| **Traditional Job Boards** | High volume of corporate roles | Not tailored to early-stage startups, co-founder matching, grants, or investor discovery. | 
| **Generic Event Platforms** | Simple ticket registration | Disconnected from startup profiles, ecosystem media, and ongoing B2B partnership workflows. | 
| **Iraqi Innovators Database (iraqtech.io)** | Established paid list of 200+ Iraqi tech/small businesses | Paid, static list; no verification badges, events, opportunities, or bilingual public profiles. | 
| **VC4A / StartupBlink** | International reach, investor visibility, ecosystem rankings | Generic global directories; thin Iraq coverage, paywalled data, no local events or Arabic-first experience. | 
| **Tech Map Iraq (2017)** | Early mapping of the Iraqi tech scene | Largely dormant; no ongoing curation or workflows. | 

**Mixlat's Defensible Advantage:** Combining **verified local data** (startups, founders, partners), **bilingual editorial storytelling**, and **structured opportunity/event workflows** under one trusted, legally compliant Iraqi brand.

## 22. Financial & Resource Planning Envelope

*To be finalized with exact quotes during Phase 0 Discovery.*

| Cost Category | Key Line Items | Budget Timing | 
| ----- | ----- | ----- | 
| **Core Product & Engineering** | Tech Lead, Full-Stack Devs, Bilingual UI/UX Designer, QA | Phases 0–6 | 
| **Cloud & SaaS Infrastructure** | Hosting, PostgreSQL DB, S3 Storage, WhatsApp Business API, Email delivery | Ongoing (scales with users) | 
| **Legal & IP Registration** | Corporate setup, two separate trademark filings (Baghdad and Erbil), CMC licensing/registration, contract templates, moderation-policy review | Front-loaded Phases 0–3 | 
| **Marketplace Audit** | Independent technical, financial, and legal-liability audit of existing marketplace | Phase 0 | 
| **Offline Programs & Media** | *Mixlat Connect* venues/catering, *The Mixlat Show* video production | Phase 3–6 (offset by sponsors) | 
| **Contingency Reserve** | 15% reserve for localization QA, Meilisearch upgrade, or delivery overruns | Held across Phases 2–6 | 

## 23. Final Direction

Build Mixlat with discipline: **protect the existing marketplace until audited, treat Arabic and English as equal first-class experiences, seed the ecosystem before opening the doors, govern decisions transparently, and respect Iraq's legal boundaries absolutely.**

## Appendix A. v1.5 Research Sources

*Secondary sources consulted in December 2026; to be confirmed by Iraqi counsel.*

* CMC — [Framework Regulations for Digital Platforms and Services (EN)](https://cmc.iq/ar/wp-content/uploads/2025/03/Framework-regulations-for-digital-platforms-and-services-en.pdf); [Trusted Digital Platform form](https://cmc.iq/wp-content/uploads/2026/03/Trusted-Platform.pdf)
* Al Tamimi — [New Regulatory Framework for Digital Platforms and Services in Iraq](https://turtl.tamimi.com/story/new-regulatory-framework-for-digital-platforms-and-services-in-iraq/page/1)
* JETRO Middle East IP Newsletter — [June 2026](https://www.jetro.go.jp/ext_images/_Ipnews/middle_east/ME_IP_Newsletter_202606_en.pdf), [October 2026](https://www.jetro.go.jp/ext_images/_Ipnews/middle_east/ME_IP_Newsletter_202610_en.pdf); Inventa — [Iraq Kurdistan is now an independent IP jurisdiction](https://inventa.com/en/ng/news/article/30/iraq-kurdistan-is-now-a-completely-independent-ip-jurisdiction)
* Data protection — [Kukie: Iraq data protection 2026](https://kukie.io/blog/cookie-consent-iraq-website-privacy); [Levellers: AI regulation in Iraq](https://www.levellers.ai/what-is/ai-regulation-iraq)
* Cybercrime bill — [The New Arab](https://www.newarab.com/news/iraq-lawmakers-debate-controversial-cybercrime-bill); [Rudaw](https://www.rudaw.net/english/categories/iraq/1078261)
* Cloud & hosting — [Access Partnership: Iraq's Cloud Computing Policy](https://accesspartnership.com/access-alert-introducing-iraqs-cloud-computing-policy); [Iraqi News: national data centres](https://www.iraqinews.com/?p=238916)
* Payments — [Maizny: Iraq payment gateways](https://maizny.com/en/guides/iraq-payment-gateways); [Qi Card online gateway](https://qi.iq/en/merchants/online-payment-gateway)
* WhatsApp — [Meta: WhatsApp Business Platform pricing](https://developers.facebook.com/docs/whatsapp/pricing); [Gupshup changelog, Oct 2026](https://partner-docs.gupshup.io/changelog/october-2026)
* Market & funding — [Tracxn: Iraq](https://tracxn.com/d/geographies/iraq/__MqqTYQpms3Zdt99rMUzg_Fbk0w1UmL0zLZ5d7DCJ3Ws); [Dealroom: Iraq](https://dealroom.co/countries/iraq/); [Middle East Uncovered](https://www.themiddleeastuncovered.com/p/iraqs-dreams-of-startup-success-derailed); [Fintech News UAE](https://fintechnews.ae/26767/iraq/momentum-builds-to-tap-iraqs-startup-opportunity/); [Iraqi News: Orange Corners alumni](https://www.iraqinews.com/iraq/iraqi-startups-secure-investment-as-confidence-in-tech-sector-grows)
* Ecosystem & competitors — [Iraqi Innovators database](https://iraqtech.io/startups-database); [VC4A Iraq](https://vc4a.com/ventures/countries/iraq); [Wamda: Netaj Nawat](https://www.wamda.com/index.php/en/2025/06/netaj-launches-nawat-iraq-vc-studio-high-potential-startups); [Wamda: IFC Scale Iraq](https://www.wamda.com/index.php/en/2024/01/ifc-ivp-launch-scale-iraq-initiative-support-iraqi-startups); [Iraq Business News: company registration platform](https://www.iraq-businessnews.com/2026/04/27/new-digital-platform-for-company-registration-in-iraq/)