# Emergency Domestic Water Tanker Quality, Schedule and Grievance Verification System (`#8101`)

- **Issue:** `#8101` — `[NSOC26][level3][feature] Emergency domestic water tanker quality, schedule and grievance verification system`
- **Route:** `/learn/emergency-water-tanker-verification` (auto-discovered via [`src/learn/routes/emergency-water-tanker-verification.js`](../src/learn/routes/emergency-water-tanker-verification.js); zero edits to `src/App.jsx` or existing files)
- **Feature Module:** [`src/features/emergencyWaterTankerVerification/`](../src/features/emergencyWaterTankerVerification/)
- **Schema Version:** `1.0.0`
- **Reference Verification Date:** `2026-12-30`

## Acceptance Criteria Coverage

1. **Issuing authority, service zone, schedule update, and verification status**
   - Every official tanker schedule and authorized supply point displays issuing authority, service zone, schedule update timestamp, last verified date, effective window (with expired-window flagging), and verification status.
   - Fail-safe verification precedence: `missing_date` → `unavailable` (invalid/non-allowlisted URL suppressed) → `conflicting` (side-by-side display without guessing a winner) → `stale` (> 90 days) → `incomplete` (no static ward timetable attached) → `review_due_soon` (61–90 days or clock skew) → `verified` (≤ 60 days on approved HTTPS official host).
2. **Official complaint and testing authority contacts**
   - Includes municipal and state escalation contacts for Delhi (DJB / PGMS), Bengaluru (BWSSB / IPGRS / Janaspandana), Mumbai (BMC / Aaple Sarkar), Chennai (CMWSSB), Hyderabad (HMWSSB / Prajavani), plus an explicit national fallback for unlisted states/UTs (`india.gov.in` + CPGRAMS).
   - Includes water-testing and drinking-water standards contacts: NABL, BIS (IS 10500), CPCB SPCB/PCC directory, JJM-WQMIS, and DJB daily water-quality testing desk.
3. **Duplicate report handling and status tracking**
   - Computes deterministic, non-reversible duplicate fingerprints (`dup_<hex>`) over jurisdiction, normalized service zone, optional schedule/point target, category, and observed date — plus near-match detection within a 3-day window.
   - Supports linking during intake, post-hoc linking (with cycle and self-link prevention), transitive canonical root resolution, unlinking, duplicate cluster view with `< 5` small-count privacy suppression flag, and validated local status transitions (`submitted_locally`, `duplicate_linked`, `acknowledged_ref_recorded`, `under_authority_review`, `testing_requested`, `resolved_reported`, `closed_unverified`) with chronological audit timeline and masked docket references (`[MASKED_REF:***XXXX]`).
4. **Clear warnings against treating user reports as laboratory results**
   - Prominently displayed in the top safety banner, water-quality advisories panel, report intake form, duplicate clusters, every report card, status timeline notes, and JSON/CSV/printable exports.
   - Invariants enforce `layer: 'citizen_report'`, `verifiedOfficial: false`, and `isLaboratoryResult: false` on all resident reports. Unverified safety-claim wording triggers an explicit warning without being treated as fact.

## Explicit Non-Claims & Privacy Safeguards

- Does **NOT** certify drinking water as safe or potable.
- Does **NOT** publish unverified quality claims as official facts.
- Does **NOT** submit complaints or live-sync status with government portals.
- Does **NOT** expose live tanker GPS coordinates, speculative ETAs, or driver personal phones.
- Automatically scrubs Aadhaar, PAN, email, Indian mobile numbers, OTP/PIN/passwords, UPI/IFSC identifiers, consumer IDs (`K-No`, `RR-No`, `CAN`, `CCN`), and flat/house/door numbers.
- Browser persistence (`chs_emergency_water_tanker_verification_v1`) is **off by default** (explicit opt-in checkbox + **Clear All Saved Data** purge).
- CSV export neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR).
- Official links are restricted strictly to HTTPS URLs on `.gov.in`, `.nic.in`, or exact `nabl-india.org` / `www.nabl-india.org` with zero embedded credentials.

## Sample & Source Data Note

All official portal URLs reuse verified entries already catalogued in this repository. Sample schedules marked `[Illustrative]`, synthetic edge cases (`sch-dl-central-w79-a/b`, `sch-ts-hmwssb-central`, `sch-other-unavailable`), and sample resident reports (`REP-DEMO-*`) contain zero real personal information.

## Files Added (14 New Files, 0 Existing Files Modified)

- `src/learn/routes/emergency-water-tanker-verification.js`
- `src/features/emergencyWaterTankerVerification/schema.js`
- `src/features/emergencyWaterTankerVerification/privacy.js`
- `src/features/emergencyWaterTankerVerification/storage.js`
- `src/features/emergencyWaterTankerVerification/catalog.js`
- `src/features/emergencyWaterTankerVerification/engine.js`
- `src/features/emergencyWaterTankerVerification/DirectoryPanels.jsx`
- `src/features/emergencyWaterTankerVerification/EmergencyWaterTankerVerification.jsx`
- `src/features/emergencyWaterTankerVerification/workspace.css`
- `src/features/emergencyWaterTankerVerification/schemaAndPrivacy.test.js`
- `src/features/emergencyWaterTankerVerification/engine.test.js`
- `src/features/emergencyWaterTankerVerification/EmergencyWaterTankerVerification.test.jsx`
- `src/features/emergencyWaterTankerVerification/EmergencyWaterTankerVerification.ssr.test.jsx`
- `docs/issue-8101-emergency-water-tanker-verification.md`

## Verification Commands

```bash
npx vitest run src/features/emergencyWaterTankerVerification src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyWaterTankerVerification src/learn/routes/emergency-water-tanker-verification.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyWaterTankerVerification src/learn/routes/emergency-water-tanker-verification.js
npm run contracts:check
npm run services:validate
npm run build
```
