# Mixlat UI/UX Review and Delivery Roadmap

**Review baseline:** `main` at `a0e5f3b0be204646e2fb5095535c0d24c6089548`  
**Scope reviewed:** global design tokens, locale layout, homepage, navigation, search, reusable cards, startup/opportunity/event discovery, and the existing Stitch design references.

## Executive assessment

Mixlat already has a coherent visual direction: warm cream surfaces, near-black typography, a restrained coral accent, Plus Jakarta Sans / IBM Plex Sans Arabic, rounded cards, and a dedicated RTL token treatment. The implementation also includes several good foundations: semantic page landmarks, skip navigation, visible focus styling, reduced-motion handling, mobile safe-area support, and a mobile tab bar.

The right next step is **incremental product UX refinement**, not replacing the design system. Preserve the current identity and improve the quality of journeys, especially discovery, conversion, and bilingual consistency.

## Findings and priorities

### P0 — Search must work for keyboard users

**Observed:** the homepage search suggestions were opened on focus and closed on input blur with a timer. Result links prevented the normal mouse-down focus behavior, so keyboard users could not reliably move from the search field into suggestions.

**Change in this branch:** keep the suggestion panel open while focus moves within the search component; allow Tab to reach suggestion links; Arrow Down moves focus to the first suggestion; Escape closes the panel and returns focus to the input. This retains the server-friendly GET form and does not change search destinations or data behavior.

**Acceptance:** test with keyboard only: focus search, type a query, press Arrow Down, Tab through result links, activate a result, and press Escape to dismiss. Verify mouse/touch selection still works.

### P1 — Make discovery feel like one connected experience

**Implemented in this branch:** homepage form submission now opens a bilingual unified results route covering public startups, upcoming published events, and published opportunities. The route supports a city filter, groups results by type, reuses existing cards and directory links, and provides an empty state. Existing directory routes and data models remain unchanged.

**Remaining refinement:** add pagination or a “load more” pattern if real catalogue size makes the current per-category preview limit insufficient. Keep query logging bounded and avoid exposing private or unverified records.

### P1 — Improve filters on small screens

The startup and opportunity directories use several filters. Keep the existing collapsible filter approach, but standardize:
- a visible active-filter count and removable filter chips;
- a clear-all action that is easy to reach on mobile;
- a result count that updates with the applied filters;
- preservation of filters when users open a result and navigate back;
- sensible empty-state recovery actions.

### P1 — Make profile and opportunity cards more decision-useful

Keep cards scannable and avoid adding decorative density. Across startup, opportunity, and event cards, standardize:
- one primary title and one clear next action;
- verification / self-reported status that is visible but not overstated;
- location, category, stage, and deadline as compact metadata;
- consistent image aspect ratios and fallbacks;
- consistent card heights without truncating critical status or deadline information.

### P1 — Arabic/English parity is a release criterion

The root layout correctly sets `lang` and `dir`, and the stylesheet has Arabic-specific font metrics. Continue auditing every user-facing flow for:
- mirrored layout and directional icons where appropriate;
- Arabic line-height and non-negative letter spacing;
- numerals, dates, phone numbers, and mixed-direction URLs;
- validation, error, empty, confirmation, and email content in both languages;
- equal feature availability, not merely translated navigation.

Native Arabic review remains necessary before public launch; machine translation is not an acceptance test.

### P2 — Navigation and mobile polish

The site already has desktop navigation, a compact mobile menu, and a bottom tab bar. Test the complete navigation system at narrow phone widths, landscape, tablet, and desktop. Confirm:
- active route indication remains visible and is announced;
- menu closes predictably after navigation;
- controls have comfortable touch targets;
- bottom tabs never obscure forms, dialogs, or page actions;
- account and admin links are discoverable without crowding the primary navigation.

### P2 — Accessibility and motion

Retain reduced-motion support and visible focus. Extend manual checks to keyboard order, focus return after menus/dialogs, accessible names for icon-only controls, contrast in hover/disabled states, zoom at 200%, and screen-reader announcements for changing search/filter results.

## Visual direction to preserve

- Warm cream background and restrained near-black / coral palette.
- Strong editorial typography and generous whitespace.
- Clear hierarchy over excessive gradients, glass effects, shadows, or animation.
- Real product imagery and purposeful data visualization rather than generic decorative graphics.
- Arabic typography sized and spaced for readability, not forced into Latin metrics.

## Delivery sequence

1. **Search accessibility** — implemented in this branch; validate locally.
2. **Unified search journey** — design and implement without breaking existing directory URLs.
3. **Directory filter consistency** — startup, opportunity, and event discovery.
4. **Profile conversion** — improve startup profile contact / introduction / investor-access clarity.
5. **Account onboarding** — role-aware next steps and completion guidance for founders, investors, mentors, and partners.
6. **Bilingual responsive QA** — route-by-route checklist and native Arabic review.
7. **Admin usability** — prioritize task queues, status clarity, safe destructive actions, and clear empty states.

## Validation protocol

Run from `web/` with Node 24 (matching the repository workflow):

```powershell
npm ci
npm run lint
npm run typecheck
npm run build
```

Then start the production build and run `npm run test:smoke`. Manually verify representative routes in both `/en` and `/ar` at phone, tablet, and desktop widths. Do not mark a change complete solely because the code was committed; record the actual local/CI result.

## Guardrails

- Preserve the current Next.js / React / TypeScript architecture and data model unless a measured requirement proves otherwise.
- Do not introduce paid services or dependencies for cosmetic improvements.
- Do not invent startup traction, verification, funding, investor status, or event attendance.
- Keep the distinction between Mixlat-verified and self-reported information explicit.
- Keep regulated investment intermediation, payments, and paid ticketing behind the existing legal and compliance gates.
