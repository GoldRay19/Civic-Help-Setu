# Public University Disability Accommodation & Accessible Examination Compliance Tracker

- **Issue:** `#5799` (`[NSOC26][level3][feature]`)
- **Auto-discovered Route:** `/learn/public-university-disability-accommodation-tracker`
  - Route registry: [`src/learn/routes/public-university-disability-accommodation-tracker.js`](../src/learn/routes/public-university-disability-accommodation-tracker.js) (auto-discovered by `src/learn/LearnRoutes.jsx` with zero edits to `App.jsx` or shared registries).

## Purpose & Boundaries

This module is a **citizen-facing transparency and preparation guide**, NOT an official university portal, government approval system, or legal adjudication tool.

- **Can display:** Statutory frameworks (RPwD Act 2016, DEPwD 2018 Examination Guidelines, UGC Accessibility Framework, CCPD Redressal), structured compliance disclosures, responsible offices, publication dates, last-verified timestamps, version diffs, and explicit missing/stale/conflicting/superseded/withdrawn states.
- **Cannot do:** Approve accommodations, certify disability, accept medical diagnoses/UDID/roll numbers, claim live synchronization with university ERPs, or replace Equal Opportunity Cells, Controllers of Examinations, CCPD, or State Commissioners for Persons with Disabilities.

## Participating Departments & Primary Citizen Journeys

1. **Students & Families:** Check published examination accommodation rules, deadlines, and responsible offices for a specific governing authority (Central, State, Technical, or Open).
2. **Preparation Seekers:** Walk through a 5-step accessible workflow with opt-in local draft recovery, privacy screening, readiness checklist, and redacted printable/downloadable summary.
3. **Advocates & Equal Opportunity Cells:** Compare notice versions side-by-side, inspect superseded/withdrawn reasons, flag conflicts against DEPwD 2018 baseline rules (e.g., 20 min/hr compensatory time), and follow official escalation pathways.
4. **Contributors & Transparency Reviewers:** Submit and review public circular updates via a local role-aware queue with schema validation, official HTTPS URL enforcement, and duplicate detection.

## Data Ownership, Update Cadence & Source Verification

| Responsibility | Owner / Policy |
| --- | --- |
| **Data Ownership** | Civic Help Setu Higher Education Accessibility Maintainers (Community Transparency Index) |
| **Statutory Reference Cadence** | Quarterly review of official DEPwD (`disabilityaffairs.gov.in`), UGC (`ugc.gov.in`), and CCPD (`ccdisabilities.nic.in`) publications |
| **University Circular Cadence** | Reviewed before each semester examination cycle (fresh ≤ 90 days, aging 91–180 days, stale > 180 days) |
| **Source Verification Rule** | All authority-specific URLs must use HTTPS on `.gov.in`, `.nic.in`, `.ac.in`, or `.edu.in` domains; missing sources are marked `Guidance Awaiting Verification` |
| **Unpublished Field Policy** | Stored as `null` and listed under `unavailableFields` — never estimated or inferred |
| **Fixture Provenance** | Sample university records in `catalog.js` are explicitly labeled `illustrative_sample` and contain zero real personal data, phone numbers, emails, or identifiers |
| **Maintenance Responsibilities** | Keep superseded/withdrawn notices linked to replacements; record append-only audit events with source attribution and ISO timestamps; re-run validation & security lint on updates |

## Privacy by Design

- **Session-only by default:** Zero bytes written to `localStorage` unless the user explicitly checks the local-storage opt-in consent box.
- **Reuses shared sanitizers:** Built on `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
- **Non-echoing blocking:** Rejects Aadhaar, PAN, Voter/Passport IDs, UDID/disability certificate numbers, roll/enrollment numbers, labeled medical diagnoses, phone numbers, emails, OTPs/passwords/tokens, GPS coordinates, and base64 data URIs without echoing offending input.
- **Quick Clear / Reset Session:** Immediately purges in-memory state and opt-in local storage.

## Reused Repository Components & Utilities

- `src/components/common/StandardPageHeader.jsx` (breadcrumbs & accessible page heading)
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState` with bounded retry)
- `src/components/common/StaleDataNotice.jsx` (non-blocking stale-source banner)
- `src/utils/a11yLandmarks.js` (`announceToScreenReader`)
- `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`)

## Automated Test Coverage

- `schemaAndPrivacy.test.js`: Schema validation, forbidden keys, non-echoing PII/ID/medical/credential blocking, official HTTPS URL allowlist, and fixture hygiene.
- `engine.test.js`: Freshness buckets, jurisdiction isolation, search/facets/sorting/pagination, incomplete/conflicting detection, version comparison, workflow transitions, duplicate detection, role-aware admin review, summary metrics, storage consent/recovery/purge, and redacted export generation.
- `PublicUniversityDisabilityAccommodationTracker.test.jsx`: End-to-end citizen workflow, draft recovery, jurisdiction isolation warnings, notice diff & withdrawn reason display, admin duplicate flagging & role gating, privacy blocking, Hindi toggle, keyboard tab navigation, accessible SVG + table summary, offline/error/retry recovery, and Quick Clear.
- `PublicUniversityDisabilityAccommodationTracker.ssr.test.jsx`: SSR smoke test and auto-discovered learn route validation.

## Manual Verification Checklist

- [ ] **Mobile layout (320px–640px):** No horizontal overflow; tab buttons wrap cleanly; touch targets are ≥ 44px tall.
- [ ] **Keyboard-only navigation:** Tab/Shift+Tab reaches every control with visible focus rings; `ArrowLeft`/`ArrowRight`/`Home`/`End` navigate tabs.
- [ ] **Screen-reader labels:** Single `<h1>`, explicit `<label htmlFor>`, `role="tablist"`/`tab`/`tabpanel`, `aria-live` status updates, paired data table under SVG charts.
- [ ] **External-link safety:** All official portal links open with `target="_blank" rel="noopener noreferrer"` and pass `.gov.in`/`.nic.in`/`.ac.in`/`.edu.in` HTTPS validation.
- [ ] **Source freshness & honesty:** Stale (>180d), aging (91–180d), unverified, conflicting, superseded, withdrawn, and unavailable fields render clearly with escalation guidance.
- [ ] **Print-friendly view:** `Print-Friendly View` opens a safe plain-text window via `fillTextPrintWindow`, and `@media print` hides interactive controls and prints clean black-on-white output.
- [ ] **Offline / error recovery:** Toggling DevTools Offline shows the offline alert while preserving loaded records; `Test Error & Retry State` recovers cleanly.

## Verification Commands

```bash
npx vitest run src/features/publicUniversityDisabilityAccommodationTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicUniversityDisabilityAccommodationTracker src/learn/routes/public-university-disability-accommodation-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicUniversityDisabilityAccommodationTracker src/learn/routes/public-university-disability-accommodation-tracker.js
npm run build
```
