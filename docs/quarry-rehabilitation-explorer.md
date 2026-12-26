# Quarry Rehabilitation Plan Milestone & Post-Closure Monitoring Explorer (#6224)

Route: `/learn/quarry-rehabilitation-explorer`  
Feature directory: `src/features/quarryRehabilitationExplorer/`  
Route registration: `src/learn/routes/quarry-rehabilitation-explorer.js`

## 1. Purpose & Scope

This public-information explorer tracks published quarry closure, rehabilitation, and post-closure monitoring commitments. It separates planned target dates from verified completion reports, monitors publication gaps across **drainage**, **slope stability**, and **revegetation**, preserves closure plan revision history, and provides printable project summaries with source citations.

## 2. Data Provenance

The initial dataset (`catalog.js`) is an **illustrative synthetic demonstration snapshot** (`synthetic_demonstration`).

- No real government permit numbers, legal determinations, phone numbers, email addresses, or private site-access details are included.
- Placeholder `.example.gov.in` URLs mark where maintainers attach verified official documents after editorial review.
- Every record explicitly exposes:
  - `jurisdictionId` / `jurisdictionLabel`
  - `authority`, `district`, `mineralCategory`, and `permitRef`
  - `officialSourceUrl`
  - `publicationDate`, `effectiveDate`, `lastVerifiedDate`, and `reportingPeriod`
- Jurisdiction-specific templates (`JURISDICTION_PROFILES`) control default monitoring cadence (`quarterly`, `half-yearly`, `annual`), freshness/staleness thresholds, and framework disclaimer notes.

## 3. Operational Safety & Privacy Controls

Implemented in `privacy.js`:

- Strips forbidden operational/personal keys (`gateCode`, `gatePin`, `keyboxCode`, `magazineLocation`, `exactAccessCoordinates`, `internalAccessNotes`, `contractorPrivatePhone`, `siteManagerEmail`, `aadhaarNumber`, `panNumber`, etc.) before rendering public-facing views, citations, or CSV exports.
- Redacts emails, phone numbers, ID patterns, gate/access codes, high-precision GPS coordinates, and explosive/magazine location phrases from free-text fields and local preparation notes.
- Validates external URLs strictly (`http:` / `https:` only) to block unsafe schemes.
- Neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`) during CSV export.

## 4. Non-Inference Rules

- **Missing monitoring periods** are flagged neutrally as publication gaps (`missing_publication`). A missing period never concludes non-compliance or proves an inspection did not occur.
- **Passed planned completion dates** without a linked verified completion report are flagged neutrally; extensions, pending uploads, or authority review timelines may apply.
- **Stale records** (exceeding the jurisdiction `staleThresholdDays`), **conflicting dates**, and **unavailable upstream sources** are surfaced visibly with recovery guidance rather than silently presented as current.

## 5. Editorial Review & Maintenance Workflow

Before replacing illustrative entries with real published disclosures, maintainers must:

1. Verify every document link against the issuing State Mining & Geology Department, Pollution Control Board, Forest Division, or District Mineral Cell portal (`https://` URLs only).
2. Confirm `publicationDate`, `effectiveDate`, `lastVerifiedDate` (`YYYY-MM-DD`), and `reportingPeriod` (`YYYY-Q1`..`Q4`, `YYYY-H1`..`H2`, or `YYYY`).
3. Preserve older closure plans as `superseded` and record field-level diffs in `revisionHistory` when an amendment or extension is approved.
4. Run `validateQuarryRecord()` checks via the test suite to confirm schema integrity, valid date boundaries, and absence of sensitive operational or personal keys.
5. Re-verify active records within each jurisdiction's configured freshness window (default: 180 days; 150 days for template B; 120 days for forest-interface template C).

## 6. Verification

Run:

```bash
npx vitest run src/features/quarryRehabilitationExplorer/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/quarryRehabilitationExplorer src/learn/routes/quarry-rehabilitation-explorer.js
npm run build
```
