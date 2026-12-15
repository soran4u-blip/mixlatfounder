# Mixlat — Project Manager Delivery Backlog

**Baseline:** `main` at `a0e5f3b0be204646e2fb5095535c0d24c6089548` (14 December 2026)  
**Product baseline:** `mixlat_master_project_plan_v1_5.md`  
**Status:** Working execution register; items are not complete until evidence and acceptance criteria are recorded.

## Delivery rules

1. Preserve and audit the existing marketplace before any integration, migration, or replacement decision.
2. Preserve the current application and database until an evidence-based architecture decision is approved. The web README documents known deviations (SQLite, custom auth, local uploads, in-memory rate limiting); treat these as explicit risks, not permission for an unplanned rewrite.
3. Keep Arabic RTL and English LTR as protected core quality gates.
4. Do not expose private founder metrics, pitch decks, investor details, or contact information without authorization and logged consent.
5. Keep verification earned through due diligence; never make it a paid placement.
6. Do not enable investment intermediation, paid ticketing, payments, or other regulated activity before Iraqi counsel confirms the applicable approvals.
7. Work in focused branches and pull requests. Do not push speculative changes directly to `main`.
8. A feature is not done until lint, typecheck, production build, smoke tests, and relevant manual EN/AR checks pass.

## P0 — Restore delivery confidence

### CI failure
- [ ] Diagnose the failing GitHub Actions run and retrieve the failing step/log.
- [ ] Reproduce in a clean Node 24 environment.
- [ ] Fix the root cause without skipping or weakening checks.
- [ ] Confirm lint, typecheck, production build, health check, and smoke suite pass.
- [ ] Keep PR CI required and blocking.

**Current evidence:** Latest inspected run `49295575065` failed in job `web`. The GitHub log download currently returns BlobNotFound and step summaries are unavailable, so the exact failing command remains unknown. Tracking issue: #TBD.

## P1 — Product quality and security

### Bilingual UX and accessibility
- [ ] Audit every public route in English and Arabic for missing translations, directionality, overflow, focus order, and mobile layout.
- [ ] Check shared navigation, footer, forms, validation messages, empty states, tables, dialogs, and admin screens in RTL.
- [ ] Verify keyboard access, visible focus, labels, error announcements, contrast, and touch targets against WCAG 2.1 AA.
- [ ] Have a native Arabic reviewer approve production copy and search behavior.

### Identity, authorization, and privacy
- [ ] Map every route, server action, and API endpoint to an explicit role/ownership rule.
- [ ] Test IDOR boundaries for private founder data, pitch decks, member exports, event attendee lists, and admin operations.
- [ ] Verify account deletion, export, consent capture/withdrawal, session revocation, password reset, and audit-log behavior.
- [ ] Review rate limits across multiple instances; current in-memory implementation is not shared.
- [ ] Review email-link lifecycle, token expiry, single-use behavior, and leakage in logs/outbox.
- [ ] Add security regression tests for each confirmed finding.

### Upload and operational security
- [ ] Move uploads to private object storage before production scale; keep pitch decks private and use short-lived authorized downloads.
- [ ] Add malware scanning and file-type/content validation to uploaded assets.
- [ ] Define backup encryption, retention, restore test, and RPO/RTO evidence.
- [ ] Confirm trusted proxy configuration and production HTTPS/security headers.

## P1 — Reliability and operational readiness

- [ ] Define staging and production environment separation; staging must use anonymized data.
- [ ] Verify migrations, startup behavior, health checks, graceful failures, and database backup/restore.
- [ ] Configure verified transactional email domain and test sign-in, reset, event, and moderation notifications.
- [ ] Add uptime/error monitoring and alert ownership.
- [ ] Add operational runbooks for incidents, account recovery, moderation, and restore.

## P2 — Ecosystem product improvements

- [ ] Improve founder/startup profile completion and verification workflows with transparent criteria and clear status.
- [ ] Improve event organizer lifecycle: draft → review → publish → registration → check-in → attendance/export.
- [ ] Improve opportunities moderation, deadline handling, application tracking, and expired-item archiving.
- [ ] Add admin queue prioritization, ownership, auditability, and operational metrics.
- [ ] Improve discovery/search after measuring Arabic normalization and relevance; benchmark before selecting a new search engine.
- [ ] Improve investor/mentor workflows only within the plan's vetting, privacy, and double-opt-in rules.
- [ ] Add media/academy only after core MVP quality and content operations are ready.

## P2 — Content and ecosystem seeding

- [ ] Establish verified startup/founder onboarding pipeline and evidence requirements.
- [ ] Build a real event calendar and partner pipeline; secure written logo/claim permissions.
- [ ] Seed opportunities with source, eligibility, deadline, and last-verified date.
- [ ] Create an editorial review and bilingual publishing workflow.
- [ ] Track the v1.5 launch baselines and use the plan's 80% seeding gate for Go/No-Go.

## P0 — Legal and launch gates (external owner required)

- [ ] Engage Iraqi counsel covering Federal Iraq and Kurdistan Region.
- [ ] Confirm CMC platform classification/licensing and written pilot/beta position.
- [ ] Confirm hosting/data-location requirements before selecting production region.
- [ ] Review privacy notice, terms, retention, consent, and deletion against applicable Iraqi law.
- [ ] Confirm trademark/company-name position in both jurisdictions.
- [ ] Keep paid ticketing, local payment rails, investment facilitation, and marketplace commercial changes disabled until cleared.
- [ ] Commission independent security review and external penetration test before public launch.

## Decision log

| Date | Decision | Rationale / evidence |
|---|---|---|
| 2026-12-14 | No speculative code changes to CI | The latest run is failed, but the failing step/log is not currently retrievable. Root cause must be evidenced before changing workflow behavior. |
| 2026-12-14 | Preserve current app architecture pending audit | The README records known deviations from v1.5; migration choices need measured risk, cost, and data impact. |

## Definition of done

A work item closes only with:
- linked commit/PR and changed-file summary;
- automated checks and test results;
- relevant manual EN/AR and mobile verification;
- security/privacy impact assessment where applicable;
- deployment/rollback notes for production-impacting changes;
- named external approval where legal or regulatory gates apply.

## GitHub execution tracking

- CI root-cause investigation: [Issue #2](https://github.com/soran4u-blip/mixlatfounder/issues/2)
- Production security/infrastructure readiness: [Issue #5](https://github.com/soran4u-blip/mixlatfounder/issues/5)
- Iraq legal/privacy/CMC launch gates: [Issue #6](https://github.com/soran4u-blip/mixlatfounder/issues/6)
- Bilingual RTL/LTR and mobile QA: [Issue #7](https://github.com/soran4u-blip/mixlatfounder/issues/7)
- Sensitive API smoke-test coverage: [Draft PR #4](https://github.com/soran4u-blip/mixlatfounder/pull/4)
