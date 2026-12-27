# Coastal Regulation Zone (CRZ) Public Hearing Document & Objection Tracker (#6206)

Route: `/learn/crz-public-hearing-tracker`  
Route module: `src/learn/routes/crz-public-hearing-tracker.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; `src/App.jsx` is not modified).

## Overview

A source-linked, accessible, mobile-friendly public information workspace that helps coastal communities locate CRZ hearing notices, verify official document versions and phases, inspect accessibility and map alternate text, flag missing annexures or broken links, keep community concerns strictly separated from factual records, save privacy-gated local non-legal notes, and generate printable hearing preparation packs.

## Data Model & Provenance Separation

All data records live in `src/features/crzPublicHearingTracker/catalog.js` and are kept **strictly separate**:

1. **`CRZ_HEARING_NOTICES`** — Official portal reference records (`isIllustrativeDemo: false`, `provenanceType: 'official-portal-reference'`) link only to public authority hosts already verified in this repository (`docs/issue-3846-crz-review.md`) and leave unverified dates, venues, deadlines, and contacts explicitly `null`. Illustrative workflow demo records (`isIllustrativeDemo: true`, `provenanceType: 'illustrative-workflow-demo'`) use fictional `.example` URLs and demonstrate amendments, postponements, cancellations, multi-phase projects, missing annexures, broken links, stale verification, and conflicting deadline excerpts without fabricating government rules or contact details.
2. **`EDITORIAL_EXPLANATIONS`** — Plain-language summaries stored separately and gated by `getPublishableExplanation()`, which hides any entry unless `reviewStatus === 'approved'`, `reviewerRole`, and `reviewedDate` are all present.
3. **`COMMUNITY_SUBMISSIONS`** — Non-official community concerns and submitted opinions rendered only in the dedicated **Community Concerns** tab with an explicit non-authoritative disclaimer.
4. **`DOCUMENT_PROVENANCE_LOG`** — Immutable provenance log entry for every indexed document (source URL, capture date, last checked date, source type, verification status, checksum/reference ID, and maintainer note).

Every notice record carries explicit provenance fields: `jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, and `lastVerifiedDate` (enforced by `validateNoticeRecord()`).

## Configuration & Source Updates

1. **Authority Host Allowlist**: Update `ALLOWED_AUTHORITY_HOSTS` in `src/features/crzPublicHearingTracker/privacy.js` before adding any new government HTTPS domain, and cover it in `privacy.test.js`.
2. **Freshness Thresholds**: `FRESHNESS_THRESHOLDS` in `catalog.js` marks records `fresh` (0–90 days), `aging` (91–180 days), and `stale` (>180 days) relative to `TRACKER_REFERENCE_DATE`. Update `lastVerifiedDate` **only** after re-checking the live authoritative source.
3. **Amendments, Postponements & Cancellations**: Never overwrite prior notices. Append each corrigendum, postponement, cancellation, or new phase as a separate record in `CRZ_HEARING_NOTICES` linked by `projectIdentifier`, `phase`, `versionNumber`, `supersedesId`, `supersededById`, and `linkedVersionIds`.
4. **Submission Deadlines & Timezones**: Populate `commentWindow.deadline`, `deadlineRaw`, `timezone`, and `deadlineSource` **only** when stated verbatim in the source. If a timezone is missing, leave `timezone: null` so the UI warns users not to assume one.

## Manual Review Responsibilities

- **Editorial review gate**: Plain-language interpretations must be cross-checked against the official source wording before setting `reviewStatus: 'approved'` with reviewer role and date.
- **Missing annexures & broken links**: Monitor document `linkStatus` values (`ok`, `broken`, `timeout`, `missing`, `unverified`) and export user-added local flags via CSV (`buildEditorialIssuesCsv`) for maintainer verification against official portals.
- **Document accessibility & map alt text**: Check PDF tagging, text selectability, screen-reader summaries, and descriptive `altText` for every `map` document.

## Privacy Safeguards

- `privacy.js` enforces HTTPS-only URLs without embedded credentials on `ALLOWED_AUTHORITY_HOSTS` (with `.example` allowed only for `isIllustrativeDemo: true` fixtures).
- The **Personal Notes** tab displays `PRIVACY_NOTICE` and keeps the optional contact field disabled until the user explicitly acknowledges local-only unencrypted storage.
- `scanPersonalNoteForSensitiveData()` warns users immediately when email addresses, phone numbers, Aadhaar-like 12-digit numbers, PAN-format identifiers, or 5+ decimal GPS coordinates appear in local notes.
- Hearing preparation packs omit optional contact details by default and always mark personal notes as **not a legal filing or official submission**.
- CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Local persistence (`storage.js`) uses the unique key prefix `civic_crz_public_hearing_tracker_v1_` with an automatic in-memory fallback when `localStorage` is unavailable or blocked.

## Verification

Run unit, integration, SSR, route registry tests, security lint, and production build:

```bash
npx vitest run src/features/crzPublicHearingTracker src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```

Manually verify narrow mobile viewports (360px–480px stacked layout), `@media print` hearing preparation pack output, and keyboard navigation (`Tab`, `ArrowRight`/`ArrowLeft`/`Home`/`End` across tabs, `Enter`/`Space` on buttons).
