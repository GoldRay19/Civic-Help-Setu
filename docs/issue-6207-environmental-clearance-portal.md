# Public Environmental Clearance Compliance Report & Condition Search Portal (#6207)

Route: `/learn/environmental-clearance-portal`  
Route module: `src/learn/routes/environmental-clearance-portal.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; `src/App.jsx` is not modified).

## Overview

A source-linked, accessible, offline-capable portal for indexing environmental clearance approvals, searchable condition references, amendments/extensions/superseding orders, compliance submissions, inspection observations, OCR confidence metadata, broken-link monitoring, neutral missing-period flags, and downloadable researcher citations.

## Data Model & Provenance Separation

All source records live in `src/features/environmentalClearancePortal/catalog.js` and are kept **strictly separate** from plain-language editorial summaries:

- **`CLEARANCE_RECORDS`**:
  - Official portal reference entries (`isIllustrativeDemo: false`, `provenanceType: 'official-portal-reference'`) link only to genuine public authority hosts and leave unverified dates/codes explicitly `null`.
  - Illustrative workflow demo records (`isIllustrativeDemo: true`, `provenanceType: 'illustrative-workflow-demo'`) demonstrate multi-volume reports, duplicate project names, amendments, validity extensions, superseding approvals, stale verification, unavailable source archives, OCR uncertainty, broken links, and ecological coordinate generalization without fabricating government rules, contacts, or compliance determinations.
  - Explicit provenance fields on every record: `jurisdiction`, `authority`, `sourceUrl`, `approvalDate`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`, `sourceAvailability`, and `status`.
- **`EDITORIAL_EXPLANATIONS`**:
  - Stored in a separate exported array linked by `sourceConditionId`.
  - Every explanation carries `reviewStatus` (`approved`, `pending_review`, `draft`, `rejected`), `reviewerRole`, `reviewedDate`, and `editorialNote`.
  - `getPublishableExplanation()` enforces a hard review gate: only `approved` items with reviewer role and date are rendered as plain-language summaries beside official wording.

## Configuration & Source Updates

1. **Host allowlist**: Update `ALLOWED_AUTHORITY_HOSTS` in `catalog.js` before adding a new state/authority HTTPS domain, and cover it in `privacy.test.js`.
2. **Freshness cadence**: `FRESHNESS_THRESHOLDS` marks verification `fresh` (0–90 days), `aging` (91–180 days), and `stale` (>180 days) relative to `PORTAL_REFERENCE_DATE`. Update `lastVerifiedDate` **only** after re-checking the linked authoritative source.
3. **Preserving revision history**: Never overwrite superseded orders. Append addenda, amendments, extensions, and superseding approvals to `revisions[]` and link `supersededById` / `supersedesId` on the respective records.
4. **Reporting schedules**: Populate `reportingSchedule.expectedPeriods`, `frequencyLabel`, and `dueDatesRaw` **only** when stated verbatim in the official record. Leave them `null` with `isStated: false` otherwise. Missing-period flags always carry neutral wording and never imply a legal violation.

## Manual Review Responsibilities

- **Editorial review**: Plain-language interpretations must be checked line-by-line against the original official wording before being marked `approved` with reviewer role and date.
- **OCR correction workflow**: Scanned volumes display confidence bands (`high` ≥ 90%, `medium` 70–89%, `low` < 70%, `unknown`). Reader-submitted corrections in the browser stay in a local review queue (`localStorage` with in-memory fallback) and never overwrite official source text until a maintainer verifies the scanned page.
- **Broken-link monitoring**: Monitor volume `linkStatus` entries (`ok`, `broken`, `timeout`, `unverified`) quarterly and retain archived citation metadata whenever a government PDF returns HTTP 404 or 503.

## Privacy & Ecological Safeguards

- `privacy.js` enforces HTTPS-only URLs without embedded credentials on `ALLOWED_AUTHORITY_HOSTS`.
- `generalizeCoordinates()` rounds coordinates to a ~0.05° grid cell when `ecologicalSensitivity.requiresGeneralization` is `true`.
- `sanitizeClearanceRecord()` strips restricted personal and sensitive location keys (`exactGps`, `rawCoordinates`, `privateLatLng`, `nestingSiteLatLng`, `roostCoordinates`, `breedingLocation`, `inspectorPersonalId`, `personalPhone`, `personalEmail`, `aadhaar`, `panNumber`) prior to rendering or export.
- `scanCorrectionNotes()` warns users before queueing high-precision coordinates (5+ decimals), sensitive ecology terms, emails, phone numbers, or 12-digit ID patterns.
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Verification

Run targeted tests, route registry check, security lint, and production build:

```bash
npx vitest run src/features/environmentalClearancePortal src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```

Manually check narrow mobile viewports (≤ 720px, side-by-side panes stack vertically) and keyboard navigation (`Tab`, `ArrowLeft`/`ArrowRight`/`Home`/`End` on the tablist, `Enter`/`Space` on buttons).
