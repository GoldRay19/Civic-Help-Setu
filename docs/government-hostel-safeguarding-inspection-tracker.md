# Government Hostel Resident Safeguarding, Inspection Findings & Corrective Action Tracker (`#5795`)

## Overview

- **Issue**: `#5795` — `[NSOC26][level3][feature] Government Hostel Resident Safeguarding, Inspection Findings and Corrective Action Tracker`
- **Route**: `/learn/government-hostel-safeguarding-inspection-tracker`
- **Auto-discovery file**: [government-hostel-safeguarding-inspection-tracker.js](../src/learn/routes/government-hostel-safeguarding-inspection-tracker.js)
- **Feature directory**: [src/features/governmentHostelSafeguardingTracker/](../src/features/governmentHostelSafeguardingTracker/)

This module helps residents, families, and oversight observers understand public hostel safeguarding processes, inspect published disclosures strictly by jurisdiction, compare official circular versions, and prepare privacy-safe local follow-up notes.

It **does not** submit complaints, file government applications, fetch live government inspection feeds, verify live official status, assign safety ratings, guarantee outcomes, or collect sensitive resident/minor identifiers.

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/components/common/StandardPageHeader.jsx` | Unified breadcrumbs, single `<h1>`, eyebrow, warning badge, and toolbar slot. |
| `src/components/common/AsyncStatePanel.jsx` | Accessible `LoadingState`, `EmptyState`, and `ErrorState` with retry. |
| `src/services/sourceVerificationService.js` | `formatVerificationDate` for deterministic UTC display dates. |
| `src/services/accessControl.js` | `getCurrentActor`, `subscribeActor`, and `roleOf` for role-aware admin review gating. |
| `src/services/asyncRetryPolicyService.js` | `sanitizeErrorMessage` for PII/token-safe error banners. |
| `src/utils/dataMinimization.js` | `minimizeForExternal` for baseline personal-data and secret redaction. |
| `src/utils/safeContent.js` | `sanitizePlainText` and `safeHttpUrl` for plain-text safety and URL validation. |

Cross-links connect residents to existing Civic Help Setu hostel modules without duplicating their guides:
- `/learn/public-hostel-safety-maintenance-complaint-escalation`
- `/learn/government-hostel-safety-grievance-portal-guide`
- `/learn/government-hostel-occupancy-explorer`

## Participating Departments & Boundaries

- **Central / Statutory**: MoSJE (PM-AJAY), MoTA / NESTS (EMRS), MWCD (Mission Shakti / Sakhi Niwas & Childline `1098`), UGC e-Samadhaan & National Anti-Ragging Cell (`1800-180-5522`), FSSAI Food Safety Connect, DARPG / CPGRAMS (`pgportal.gov.in`), NHRC, NCW, NALSA, and `112` / `101` / `1930`.
- **State / UT**: Social Justice / Social Welfare / Tribal / Backward Classes / Higher Education departments (Maharashtra, Karnataka, Tamil Nadu, Delhi NCT, Uttar Pradesh, Odisha, West Bengal).
- **District & Local**: DSWO, District Collector/Magistrate, District Fire Officer, District Food Safety Officer, DLSA, DCPU (minors), Warden/Superintendent, and ULB sanitation/building desks.
- **Civic Help Setu Boundary**: Informational transparency and local preparation only. Zero government affiliation, zero unofficial submission endpoints, and zero fabricated live status.

## Data Ownership, Update Cadence & Source Verification

| Responsibility | Owner & Cadence |
| --- | --- |
| Reference catalog (`catalog.js`) | Civic Help Setu Hostel Safeguarding Maintainers — central statutes reviewed **quarterly**; state portals and circulars reviewed every **30 days**. |
| Freshness thresholds | `<= 30 days`: `verified_current` · `31–180 days`: `aging` · `> 180 days`: `stale`. Explicit `conflicting`, `incomplete`, `unavailable`, `superseded`, and `withdrawn` states always override date age. |
| Official link rule | Every external link must use `https://` and match an official Indian government, statutory, or public portal domain (`.gov.in`, `.nic.in`, `.ac.in`, `antiragging.in`, `mahait.org`). |
| Missing/unpublished fields | Stored as `null` and displayed explicitly as **Unavailable** (excluded from numeric visual summary totals and counted separately). Never estimated or coerced to `0`. |
| Notice lifecycle & versioning | Replaced notices remain marked `superseded` with `supersededById`; cancelled advisories remain marked `withdrawn` with `withdrawnReason`. |
| Jurisdiction separation | Records carry `authorityId` and `jurisdictionKey` (`STATE/District/Municipality`). Cascading filters reset child dropdowns on parent changes and surface a warning banner whenever results span multiple authorities. |
| Fixture origin labeling | Walkthrough inspection scenarios are labeled `dataOrigin: 'illustrative_sample'` with synthetic masked codes (`HST-MH-PUN-01`, etc.) and non-live audit history. |
| Admin review workflow | Proposals undergo validation, PII blocking, and duplicate detection before queuing locally. Only `roleOf(actor) === 'admin'` may record review decisions (`approved_for_pr`, `needs_correction`, `rejected`) with rationale. Shared publication happens via pull request modifying `catalog.js`; production multi-user enforcement requires backend/Firebase rules. |

## Privacy-by-Design Controls

- Zero Aadhaar, PAN, mobile numbers, emails, OTPs, bank/IFSC/UPI details, room/bed/roll/enrolment/FIR numbers, or real resident/minor names stored in fixtures, logs, or exports.
- Masked facility/reference codes reject spaces, sensitive patterns, and 6+ contiguous digits.
- Free-text workflow notes auto-redact sensitive tokens before saving locally under `chs.government_hostel_safeguarding_tracker.v1`.
- Includes a **Session-only mode** toggle (in-memory only), corrupt-JSON recovery, SSR/private-mode memory fallback, and a two-step **Delete Saved Local Data** purge dialog.
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON exports strip and block forbidden keys.

## Automated Validation

```bash
npx vitest run src/features/governmentHostelSafeguardingTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/governmentHostelSafeguardingTracker src/learn/routes/government-hostel-safeguarding-inspection-tracker.js
npm run lint:security
npm run build
```

## Manual Verification Checklist

- [ ] **Mobile layout (`<= 640px`)**: Confirm header controls, tabs, cascading filters, KPI cards, visual summary bars, and tables stack cleanly with zero page-level horizontal overflow.
- [ ] **Keyboard-only navigation**: Tab through the skip link, language/plain-language/print toolbar, tablist (`ArrowLeft`/`ArrowRight`/`Home`/`End`), filter controls, workflow stepper, and two-step delete dialog with visible `:focus-visible` outlines.
- [ ] **Screen-reader labels**: Confirm single `<h1>`, `role="main"`, `aria-live="polite"` status announcements, `role="alert"` on offline/conflict/withdrawn banners, explicit `<label htmlFor>`, table `<caption>`/`scope`, and bar-chart `role="img"` labels plus paired data table disclosures.
- [ ] **External-link safety**: Verify every official external link uses `https://` and includes `target="_blank" rel="noopener noreferrer"`.
- [ ] **Source freshness & honesty**: Check Karnataka (`conflicting` side-by-side claims), Delhi (`stale` >180d + `superseded`), Uttar Pradesh (`withdrawn` reason), Odisha (`unavailable` null counts), West Bengal (`incomplete` missing fields), and Maharashtra (`verified_current` + `v1.0` vs `v2.0` diff).
- [ ] **Draft recovery & privacy**: Enter a draft containing a dummy Aadhaar (`1234 5678 9012`) or phone (`9876543210`), reload, verify the **Resume Saved Draft** banner and redaction tokens appear, test **Delete Saved Local Data**, and test **Print View**.
- [ ] **Role-aware review**: Confirm citizen/guest sessions see read-only review status and cannot approve/reject proposals; confirm duplicate proposals trigger the duplicate warning.
