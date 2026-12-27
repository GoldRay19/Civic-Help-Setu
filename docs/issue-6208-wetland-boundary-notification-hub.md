# Public Wetland Boundary Notification and Community Comment Reference Hub (#6208)

Route: `/learn/wetland-boundary-notification-hub`  
Route module: `src/learn/routes/wetland-boundary-notification-hub.js` (auto-discovered by `src/learn/LearnRoutes.jsx` without modifying `src/App.jsx`).

## Overview

This hub provides a source-linked, accessible, offline-friendly workspace for inspecting public wetland boundary notifications, draft/final/amended/withdrawn versions, map metadata and quality flags, official submission channels and deadlines verbatim as published, consultation updates, and factual objection-preparation checklists.

It strictly separates:
- **Official public profile references** (`isIllustrativeDemo: false`) linked only to verified public authority domains (`indianwetlands.in`, `swak.kerala.gov.in`, `tnswa.tn.gov.in`).
- **Illustrative workflow demo records** (`isIllustrativeDemo: true`) demonstrating version comparison, revised maps, changed consultation dates, overlapping wetland names, missing/unreadable/inconsistent map flags, and withdrawn notices without fabricating government rules, contacts, or deadlines.
- **Editorial guidance** (`EDITORIAL_GUIDE` and `OBJECTION_CHECKLIST_TEMPLATE`), always labeled as plain-language guidance rather than official rules or legal advice.

## Configuration & Data Fields

Every wetland record in `src/features/wetlandBoundaryNotificationHub/catalog.js` explicitly carries:
- `id`, `name`, `officialCode`
- `jurisdiction`: `{ state, district, authority, authorityPortalUrl }`
- `provenanceType` and `isIllustrativeDemo`
- `sourceAvailability`: `'available' | 'unavailable'`
- `activeVersionId` and immutable `versions[]` array where each version specifies:
  - `versionId`, `stage` (`draft` | `final` | `amended` | `withdrawn`), `label`
  - `noticeNumber`, `gazetteReference`
  - `publicationDate`, `effectiveDate`, `lastVerifiedDate` (ISO `YYYY-MM-DD` or `null`)
  - `supersedesVersionId`, `isWithdrawn`, `withdrawalReason`, `correctionNote`
  - `sourceUrl`, `inventoryUrl` (validated against `ALLOWED_AUTHORITY_HOSTS` and `https:` only)
  - `submissionChannel`: `{ rawText, isPublished, mode }`
  - `submissionDeadline`: `{ rawText, deadlineDate, timezone, isExtended, previousDeadlineDate }`
  - `mapMetadata`: `{ title, sheetId, scale, projection, format, publicationDate, areaHectares, zoneOfInfluence, fileStatus, fileStatusReason, inconsistencyDetails }`
  - `boundarySchedule`: `{ summary, surveyReferencesRaw, cardinalBoundaries, redactedSensitiveFields }`
- `consultations[]`: chronological hearing, postponement, deadline extension, corrigendum, and withdrawal updates preserving `originalDate` and `revisedDate` with source URLs and verification dates.

## Source Updates & Manual Review Responsibilities

1. **Quarterly review cadence** (and immediately after any gazette corrigendum or revised map release):
   - Re-verify linked PDFs and authority portals listed in `catalog.js`.
   - Update `lastVerifiedDate` **only** after confirming the linked source. The freshness evaluator marks records `aging` after 90 days and `stale` after 180 days.
2. **Preserve history — never overwrite prior versions:**
   - When a final notification, corrigendum, revised map, or withdrawal is issued, append a new entry to `versions[]` and point `supersedesVersionId` at the superseded version.
   - Retain withdrawn notices with `stage: 'withdrawn'` and `isWithdrawn: true`.
3. **Never fabricate missing metadata:**
   - Keep unknown dates, scales, notice numbers, and contacts explicitly `null` or clearly marked as unverified.
4. **Translation expert review:**
   - Update `TRANSLATION_LANGUAGES` in `translations.js` with `reviewStatus: 'expert-reviewed'`, `reviewerRole`, and `lastReviewedDate` **only** after a qualified bilingual reviewer checks the translated labels. Unreviewed languages always display a visible warning directing readers to verify official gazette text.
5. **Host allowlist updates:**
   - Adding a new state requires adding its official HTTPS host(s) to `ALLOWED_AUTHORITY_HOSTS` in `catalog.js` and adding unit test coverage.

## Privacy & Sensitive Ecological Coordinate Safeguards

- `privacy.js` enforces HTTPS-only URLs without embedded credentials.
- `sanitizePublicBoundaryRecord()` strips restricted fields such as `sensitiveCoordinates`, `exactGps`, `privateLatLng`, `nestingPoint`, `roostCoordinates`, `breedingLocation`, and personal ID keys before rendering or export.
- Local checklist progress and private notes stay in browser storage (`localStorage` with in-memory fallback for SSR/private mode) and are never sent to any server.
- `scanRepresentationNotes()` flags high-precision coordinate pairs (5+ decimals), sensitive habitat keywords (e.g., nesting site, rookery, breeding ground), emails, phone numbers, and ID patterns in user-entered notes.
- Printable summaries and downloaded `.txt` summaries intentionally exclude private notes and sensitive coordinates.

## Verification

Run targeted tests, security lint, and production build:

```bash
npx vitest run src/features/wetlandBoundaryNotificationHub src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```

Verify manually on narrow mobile width and with keyboard-only navigation (`Tab`, `ArrowLeft`/`ArrowRight` across tabs, `Enter`/`Space` selection, and print preview for the community meeting handout).
