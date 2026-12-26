# Public District Government College Faculty Vacancy and Recruitment Notice Timeline (`#5628`)

## Overview
- **Issue**: `#5628` — `[NSOC26][level3][feature] Public District Government College Faculty Vacancy and Recruitment Notice Timeline`
- **Route**: `/learn/district-college-faculty-vacancy-timeline` (auto-discovered via [`src/learn/routes/district-college-faculty-vacancy-timeline.js`](../src/learn/routes/district-college-faculty-vacancy-timeline.js); zero edits to `App.jsx`, `Navbar.jsx`, `Services.jsx`, or unrelated files)
- **Feature Module**: [`src/features/districtCollegeFacultyVacancyTimeline/`](../src/features/districtCollegeFacultyVacancyTimeline/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Provides **no** official certification, **no** legal entitlement decision, and **no** automatic government transaction.
- Excludes **all** personal candidate data (names, roll numbers, application IDs, scores, merit lists, Aadhaar, PAN, emails, phones, IFSC). Selection updates represent **aggregate counts only** and link directly to the issuing authority portal.
- Historical prior notices and superseded revisions are preserved inside `archivedHistory` and timeline stage lineage (`supersedesDocumentId` / `supersededBy`).

## Normalized Data Models (`schemas.js`, v1.0.0)
All five normalized entity types share `schemaVersion`, distinct `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`, `retrievalStatus`, `supersededBy`, `checksumSha256`, `checksumStatus`):

| Entity | Purpose |
| --- | --- |
| `authority` | State PSCs, Higher/Collegiate Education Directorates, and district roster compilers with `jurisdictionScope` (`state`, `district`, `institution`), `districtsCovered`, and official HTTPS portal URLs |
| `programme` | District government college faculty vacancy drive / post category track (`Assistant Professor`, `Associate Professor`, `Guest Faculty`, `Librarian`, etc.) with sanctioned/vacant counts, aggregate reservation breakdown (`UR`, `OBC`, `SC`, `ST`, `EWS`, `PwBD`), `logicalSeriesId`, and `archivedHistory` |
| `document` | Individual published notices (`advertisement`, `reservation_roster`, `corrigendum`, `window_extension`, `exam_schedule`, `interview_schedule`, `selection_update`, `cancellation_withdrawal`, `archived_notice`) linked to their `issuerAuthorityId` |
| `location` | Public government college campus metadata (`collegeName`, `institutionCode`, `district`, `state`, public campus address) |
| `reporting_period` | Recruitment cycle window (`applicationOpenAt`, `originalCloseAt`, `extendedCloseAt`, `applicationCloseAt`, `examDate`, `resultPublishedAt`, `cycleStatus`) |

### Version History & Migration
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records to `1.0.0`, wrapping flat provenance fields into `provenance`, normalizing `layer` -> `dataLayer`, and stamping `migratedFromVersion: '0.9.0'`.
- `diffRecordVersions()` produces deterministic field-level diffs across archived and active versions (including nested `provenance.*` and `reservationBreakdown.*`).

## Provenance, Checksums & Data Layer Separation
1. **`official`**: Published orders citing approved HTTPS domains (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`, `ugc.gov.in`, `aicte-india.org`, `upsc.gov.in`), with issuer link, publication date, retrieval timestamp, last-verified date, semver version, and SHA-256 checksum (or explicit `unavailable` status).
2. **`derived`**: Timeline rollups, KPI counts, source-health evaluations, and side-by-side contradiction alerts (`isOfficialDecision: false`).
3. **`community_submitted`**: Sanitized public correction tips and sensitive-disclosure reports (`isOfficialFinding: false`, `verifiedFinding: false`). Never mutates official records automatically.

## Ingestion Validation, Duplicate Detection & Source Health (`ingestion.js`)
- Validates required fields for all 5 entity types, ISO-8601 calendar dates/timestamps, ordering (`retrievedAt >= publishedAt`, `applicationCloseAt >= applicationOpenAt`), semver versions, official HTTPS URLs, and SHA-256 hex digest format.
- Recursively blocks forbidden PII keys and out-of-scope certification keys, plus scans free text for embedded personal candidate identifiers.
- Validates authority-to-location jurisdiction alignment (`verifyAuthorityJurisdiction()`).
- Detects exact duplicates via `computeRecordDedupeKey()` + deterministic FNV-1a `computeContentFingerprint()`.
- Rejects mutated payloads that reuse an existing semver version; archives prior active revisions into `archivedHistory` when a higher semver revision is ingested.
- Evaluates source health in strict priority order:
  1. `missing_provenance`
  2. `conflicting` (side-by-side without auto-resolution)
  3. `unavailable`
  4. `stale` (last verified > 120 days ago OR open status past close date)
  5. `review_due_soon` (last verified 91–120 days ago, or future review timestamp anomaly)
  6. `healthy`

## Privacy, Security & Retention Policy (`privacy.js`)
- **Role-based editorial boundary preview** (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read timelines, compare tables, export official/derived records, submit sanitized corrections.
  - `contributor`: Above + view correction queue.
  - `reviewer`: Above + triage editorial items & sensitive disclosures, view non-PII audit log.
  - `editor`: Above + run ingestion batches, supersede versions, opt-in export of unverified community tips.
  - `maintainer`: Full preview permissions including record archival.
  - *Production requirement*: Enforce all authorization checks server-side using verified identity claims.
- **Automatic redaction**: Masks emails, Aadhaar, PAN, IFSC, Indian phone numbers, bearer/JWT tokens, roll/application/PRN numbers, and labeled candidate names on intake and in reviewer notes.
- **Export safety**: JSON exports recursively strip forbidden keys and exclude unverified community tips by default; CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Retention**:
  - **Official archived notices**: Retained permanently as historical snapshots with superseding links and SHA-256 checksums.
  - **Derived health snapshots**: Rolling 18 months.
  - **Community correction submissions**: Sanitized on intake; unverified entries purged after 180 days unless resolved via official corrigendum.
  - **Editorial audit logs**: 3 years, referencing record IDs and role actions only (zero personal data).
  - **Personal candidate data**: Zero retention (rejected at ingestion, redacted in free text, stripped before export).

## Correction Workflow & Editorial Review
1. Contributor/public user submits a correction or sensitive-disclosure flag citing the affected drive and (optionally) an official HTTPS notice URL.
2. Intake automatically redacts sensitive patterns and tags the entry `community_submitted` / `pending_review`.
3. Reviewer triages through guarded transitions (`pending_review` -> `under_review` -> `needs_official_source` / `verified_for_draft` / `redacted_and_archived` / `rejected` / `resolved_by_corrigendum`).
4. Editor ingests the verified official corrigendum with a bumped semantic version, archiving the prior snapshot while preserving full history and audit trail.

## Maintainer Operations & Update Cadence
- **Primary Owners**: Civic-Help-Setu Higher Education Public Records Maintainers
- **Active recruitment drives**: Weekly portal check and checksum verification during open/extended windows
- **Corrigenda & selection summaries**: Event-driven within 5 working days of official publication (aggregate counts only)
- **Source-health audit**: Weekly review of `stale`, `unavailable`, `missing_provenance`, and `conflicting` flags
- **Privacy & schema audit**: Quarterly verification of PII blocking, redaction rules, and retention purge execution
- **Escalation**: Open a repository issue referencing public `programmeId` / `documentId` only — never include candidate personal data.

## Verification
```bash
npx vitest run src/features/districtCollegeFacultyVacancyTimeline/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtCollegeFacultyVacancyTimeline/ src/learn/routes/district-college-faculty-vacancy-timeline.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtCollegeFacultyVacancyTimeline/ src/learn/routes/district-college-faculty-vacancy-timeline.js
npm run build
```
