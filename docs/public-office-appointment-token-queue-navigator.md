# Public Office Appointment, Token & Queue Accessibility Navigator (#7336)

## Overview
Route: `/learn/public-office-appointment-token-queue-navigator`

An accessible, responsive, jurisdiction-aware civic workflow that helps residents navigate:
- Official appointment and pre-booked token portals across 6 public office categories (District Service Centre / e-District / Sewa Kendra, Aadhaar Seva Kendra, Passport Seva Kendra, RTO / Transport, Government Hospital OPD, and Municipal / Revenue counters).
- Walk-in and offline accessible fallbacks (prioritised automatically when a resident indicates no internet/smartphone access).
- Priority assistance & reasonable-accommodation routes grounded in statutory references (RPwD Act, 2016 and Senior Citizens Act, 2007) without guaranteeing queue bypass or asking for medical diagnoses.
- Official complaint and escalation routes (state grievance portals, CPGRAMS, and Office of the Chief Commissioner for Persons with Disabilities).
- Transparent, unconfirmed live-queue handling and a read-only feed verification gatekeeper.
- Document/evidence readiness checklists, plain-text printable summaries, and local-only correction draft generation.

## Scope & Conflict-Free Architecture
This feature adds only self-contained files and uses `src/learn/LearnRoutes.jsx` auto-discovery (`src/learn/routes/public-office-appointment-token-queue-navigator.js`), avoiding edits to `src/App.jsx`, `src/components/Navbar.jsx`, or other shared registries.

```
src/learn/routes/public-office-appointment-token-queue-navigator.js
src/features/publicOfficeAppointmentTokenQueueNavigator/
  catalog.js
  privacy.js
  schema.js
  storage.js
  translations.js
  engine.js
  workspace.css
  NavigatorPanels.jsx
  PublicOfficeAppointmentTokenQueueNavigator.jsx
  engine.test.js
  privacyAndSchema.test.js
  PublicOfficeAppointmentTokenQueueNavigator.test.jsx
  PublicOfficeAppointmentTokenQueueNavigator.ssr.test.jsx
docs/public-office-appointment-token-queue-navigator.md
```

## Live Queue Integration Boundary
Civic Help Setu has **no live integration** with government queue or token APIs. By default:
- `status` is `unconfirmed_no_integration`.
- Wait times and token numbers are suppressed and displayed as unavailable (`null`), never `0`.
- The optional Live Queue Gatekeeper panel lets users/maintainers inspect how stale (> 5 min), future-dated, disconnected, non-official-domain, missing-metric, and valid fresh HTTPS `.gov.in` / `.nic.in` payloads are handled. Any sample passing payload is strictly tagged `ILLUSTRATIVE SAMPLE ONLY`.

## Data Quality & Official Source Policy
Every source record in `catalog.js` is validated by `validateSourceRecord` and must carry:
- `authority`, `geography`, `ruleVersion`
- `sourceUrl` (HTTPS `.gov.in` or `.nic.in` only)
- `lastVerifiedAt` (ISO `YYYY-MM-DD`)
- `freshnessState`: `verified`, `outdated`, `conflicting`, `incomplete`, or `unavailable`
- `dataKind`: `official_reference` or `illustrative_demo`

No fees, daily token caps, office hours, lunch breaks, or queue wait times are invented. Where rules vary locally or are outdated/conflicting (e.g., Punjab Sewa Kendra reference), the UI surfaces a visible warning and states that the latest official portal / office notice prevails.

## Privacy & Safeguards
- Independent informational tool — does not imply government affiliation, book tokens, or guarantee outcomes.
- Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
- Never accepts file uploads or ID scans; strips disallowed upload keys.
- Automatically redacts Aadhaar, PAN, phone, email, OTP/PIN, bank account, IFSC, UPI, card numbers, and labeled token/ARN/application references in notes, exports, and local storage.
- Local draft persistence (`chs_public_office_queue_navigator_v1`) is strictly opt-in (zero writes until consent checkbox is ticked) with an in-memory fallback when `localStorage` is blocked.
- Correction draft validation blocks sensitive identifiers without echoing raw input values.

## Accessibility & UX
- Single `<h1>`, skip link, labeled form controls, and visible `:focus-visible` outlines.
- WAI-ARIA `tablist` supporting `ArrowLeft`, `ArrowRight`, `Home`, and `End` keys.
- 44px minimum touch targets, responsive CSS grid layout, English/Hindi UI toggle, and `@media print` support for the checklist.
- Explicit `loading`, `empty`, `error`, and `ready`/`success` view states.

## Assumptions & Source Update Process
- Assumptions: Statutory references (RPwD Act, 2016; Senior Citizens Act, 2007) provide baseline rights; actual counter schedules, priority desks, fees, and walk-in caps are controlled by state/district/office notifications.
- Update process:
  1. Re-verify each `sourceUrl` against the official `.gov.in`/`.nic.in` authority page before `MAX_FRESHNESS_AGE_DAYS` (180 days).
  2. Update `lastVerifiedAt` and `ruleVersion`; set `freshnessState` to `outdated`, `conflicting`, or `incomplete` whenever official notices diverge or omit local details.
  3. Run tests and lint after updates.

## Verification
```bash
npx vitest run src/features/publicOfficeAppointmentTokenQueueNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicOfficeAppointmentTokenQueueNavigator src/learn/routes/public-office-appointment-token-queue-navigator.js
npm run build
```
