# Emergency Public Notice Expiry & Superseded Alert Cleanup Service (`#8051`)

## Overview
This service helps Civic Help Setu maintainers separate active public emergency notices from notices that are **expired**, **withdrawn**, **superseded**, or **unverified** — while preserving full revision and supersession history.

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/emergency-public-notice-expiry-cleanup`
  - Route registry: [`src/learn/routes/emergency-public-notice-expiry-cleanup.js`](../src/learn/routes/emergency-public-notice-expiry-cleanup.js) (loaded automatically by `src/learn/LearnRoutes.jsx` without modifying shared files such as `src/App.jsx` or `src/components/Navbar.jsx`).
- **Feature directory:** [`src/features/emergencyNoticeExpiryCleanup/`](../src/features/emergencyNoticeExpiryCleanup/)
  - `schema.js` — Strict timezone-qualified ISO-8601 timestamp parser (`Z` or `±HH:MM` required), calendar date validator, notice/source validators, local update draft validator, and dataset integrity checks.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; redacts emails, phone numbers, Aadhaar/PAN, OTPs, coordinates, and reference codes before local storage or brief export, and validates/strips official URLs.
  - `catalog.js` — Official upstream Government of India portals (`dataKind: 'official_reference'`) and clearly labeled illustrative demo notices (`dataKind: 'illustrative_demo'`) exercising every lifecycle state and failure guard.
  - `engine.js` — Pure classification, UTC/IST boundary evaluation, supersession cycle detection, cleanup queue planning, multi-facet filtering, local-only audit entry builder, and low-bandwidth plain-text brief generator.
  - `storage.js` — Offline-first `localStorage` staging persistence with mandatory pre-save redaction and in-memory fallback.
  - `EmergencyNoticeExpiryCleanup.jsx` — Responsive, keyboard-accessible tabbed UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped `.enec-*` styles supporting light/dark theme variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile layouts, and `@media print`.

## Core Classification & Safety Rules
1. **Never auto-expire without a source condition:** A past `expiryTime` only resolves to `expired` when an explicit official `sourceCondition` is present. Otherwise, the notice is marked `unverified` with `autoExpiryBlocked: true`.
2. **Timezone-strict comparison:** Naive timestamps without `Z` or `±HH:MM` are rejected as `timezone_ambiguous` and held as `unverified`. Valid timestamps are compared strictly in UTC epoch milliseconds so IST (`+05:30`), UTC (`Z`), and negative offsets behave consistently across midnight boundaries.
3. **Missing expiry data is preserved:** Notices issued "until further orders" (`expiryTime: null`) are flagged `missing_expiry_data` and remain active or held for manual review — never auto-expired.
4. **History preservation:** Removing an eligible notice (`expired`, `withdrawn`, `superseded`) from the Active Alert View only stages its ID in local cleanup state; its original record, timestamps, source link, and revision chain remain intact in Full History & Revisions.
5. **Revisions and supersession guards:** Circular supersession chains and missing replacement notice IDs are flagged explicitly instead of silently retiring active alerts.
6. **Stale data & unavailable sources:** Notices older than the 7-day emergency verification window trigger a stale-data warning; unavailable upstream sources trigger an alert banner and block auto-expiry when combined with stale verification.

## Official Sources, Ownership & Last-Verified Dates (`dataKind: 'official_reference'`)
| Source | Owner | Jurisdiction | URL | Last Verified | Availability |
| --- | --- | --- | --- | --- | --- |
| SACHET — NDMA CAP Portal | NDMA, Government of India | India (National & State feeds) | `https://sachet.ndma.gov.in/` | 2026-12-30 | available |
| National Disaster Management Authority (NDMA) | NDMA, MHA | India (National) | `https://ndma.gov.in/` | 2026-12-30 | available |
| MHA Disaster Management Division (NDM India) | Ministry of Home Affairs | India (National) | `https://ndmindia.mha.gov.in/` | 2026-12-30 | available |
| India Meteorological Department (IMD) | Ministry of Earth Sciences | India (National & Regional) | `https://mausam.imd.gov.in/` | 2026-12-30 | available |
| Central Water Commission (CWC) | Dept. of Water Resources | India (River basins) | `https://cwc.gov.in/` | 2026-12-30 | available |
| INCOIS | Ministry of Earth Sciences | India (Coastal & Marine) | `https://incois.gov.in/` | 2026-12-30 | available |
| Odisha SDMA (OSDMA) | Government of Odisha | Odisha (`IN-OD`) | `https://www.osdma.org/emergency-contacts/` | 2026-12-27 | available |
| Kerala SDMA (KSDMA) | Government of Kerala | Kerala (`IN-KL`) | `https://sdma.kerala.gov.in/` | 2026-12-10 | unavailable |
| Assam SDMA (ASDMA) | Government of Assam | Assam (`IN-AS`) | `https://asdma.assam.gov.in/` | 2026-12-27 | available |

## Maintainer Update Process
1. Open the linked official authority portal directly to verify publication time, explicit timezone offset, validity/expiry wording, withdrawal bulletins, or revised notice IDs.
2. Update `OFFICIAL_SOURCES` and notice entries (with updated `lastVerifiedDate`, `revisions[]`, and `sourceCondition`) via pull request, or stage local review checks in the **Stage Local Update** tab before preparing a PR.
3. Run the verification commands below before merging.

## Privacy & Limitations
- **No live alert ingestion or publishing:** This tool does not poll government APIs automatically, submit updates to government portals, or confirm live emergency conditions on the ground.
- **Zero personal data:** Sample notices contain no names, phone numbers, emails, Aadhaar/PAN IDs, or private locations. Maintainer staging notes run automatic redaction before saving locally.
- **Local-only staging:** Archive actions and staged updates persist only in browser `localStorage` (with in-memory fallback) under `chs_emergency_notice_cleanup_state_v1` and are tagged `NOT_PUBLISHED_LOCAL_ONLY`.
- **Illustrative data boundary:** Demo notice records (`dataKind: 'illustrative_demo'`) illustrate lifecycle rules only and must not be treated as active public emergency alerts.

## Verification Commands
```bash
npx vitest run src/features/emergencyNoticeExpiryCleanup src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyNoticeExpiryCleanup src/learn/routes/emergency-public-notice-expiry-cleanup.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyNoticeExpiryCleanup src/learn/routes/emergency-public-notice-expiry-cleanup.js
npm run build
```
