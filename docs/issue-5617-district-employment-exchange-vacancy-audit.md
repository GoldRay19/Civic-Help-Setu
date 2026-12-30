# Public District Employment Exchange Vacancy Notice & Employer Response Audit Trail (`#5617`)

## Overview
- **Issue**: `#5617` — `[NSOC26][level3][feature] Public District Employment Exchange Vacancy Notice and Employer Response Audit Trail`
- **Route**: `/learn/district-employment-exchange-vacancy-audit` (auto-discovered via [`src/learn/routes/district-employment-exchange-vacancy-audit.js`](../src/learn/routes/district-employment-exchange-vacancy-audit.js); zero edits to `App.jsx`, `Navbar.jsx`, `Services.jsx`, or other shared files)
- **Feature Module**: [`src/features/districtEmploymentExchangeVacancyAudit/`](../src/features/districtEmploymentExchangeVacancyAudit/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Provides **no** legal rights determinations, **no** employer compliance certification, and **no** automatic submission of official applications.
- Collects and retains **no** applicant personal data (names, roll numbers, registration IDs, phones, emails, Aadhaar, PAN, EPIC, passports, IFSC, UPI, resumes, scores, or merit lists). Selection notices show **aggregate counts only**.
- Seed fixtures are clearly marked illustrative records (`isIllustrativeSeed: true`) citing verified top-level `.gov.in` / `.nic.in` official portals rather than claiming live hiring status or fabricated deep-link records.

## Normalized Data Model (`schemas.js`, v1.0.0)
All five reusable entity schemas carry `schemaVersion`, explicit `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `issuerAuthorityId`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`, `retrievalStatus`, `supersededBy`, `supersedesDocumentId`, `checksumSha256`, `checksumStatus`, `isIllustrativeSeed`):

| Entity | Purpose |
| --- | --- |
| `authority` | National/state directorates, district employment exchanges, notified employer units, and official response channels with `authorityType`, `jurisdictionId`, and approved HTTPS `officialPortalUrl` |
| `programme` | Vacancy drive, employer recruitment cycle, or employment exchange facilitation facility with `logicalSeriesId`, `effectivePeriod`, aggregate counts, and `archivedHistory` |
| `document` | Individual published notices (`vacancy_publication`, `eligibility_amendment`, `corrigendum`, `deadline_change`, `employer_response`, `selection_notice`, `official_response_channel`, `cancellation_withdrawal`, `archived_notice`), each linked to its issuer, effective period, traceable `eligibilityRules` (source URL + review date), and supersession links |
| `jurisdiction` | Hierarchical jurisdiction boundaries (`national` -> `state` -> `circle` -> `district` -> `municipal`) preventing cross-district or cross-state spillover via `matchesJurisdiction()` |
| `status` | Controlled lifecycle/window/response/availability statuses (`upcoming`, `open`, `extended`, `awaiting_employer_response`, `employer_responded`, `selection_published`, `closed`, `cancelled`, `superseded`, `unavailable`, `archived`) |

### Schema Migration & Version Diffing
- `migrateRecordToCurrentVersion()` upgrades flat `0.9.0` records into normalized `1.0.0` records (`layer` -> `dataLayer`, flat provenance -> `provenance`, flat effective dates -> `effectivePeriod`, stamped with `migratedFromVersion: '0.9.0'`).
- `diffRecordVersions()` produces deterministic field-level diffs across any two notices or archived snapshots (`added`, `removed`, `modified`).

## Source Ingestion, Deduplication & Health States (`ingestion.js`)
1. **Validation**: Checks required fields per entity, recursive forbidden PII/out-of-scope keys, free-text personal-data scanning, ISO-8601 date validity and ordering (`retrievedAt >= publishedAt`, `endAt >= startAt`), semver versions, approved HTTPS official domains (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`), SHA-256 hex digest format, and authority-to-record jurisdiction alignment (`verifyAuthorityJurisdiction()`).
2. **Deduplication & Version Immutability**:
   - Exact match (`entityType::logicalKey::version` + matching dual FNV-1a content fingerprint) -> skipped as duplicate.
   - Mutated payload reusing an existing semver version -> rejected (`VERSION_MUTATION_CONFLICT`).
   - Higher semver revision -> active record updated and prior snapshot moved to `archivedHistory` with `retrievalStatus: 'archived'` and `supersededBy` set.
   - Late-arriving older semver revision -> archived under `archivedHistory` without overwriting active state.
3. **Explicit Source Health Priority Order**:
   1. `missing_provenance`
   2. `conflicting` (explicit `conflictsWith` or automatic contradictions across active status, vacancy count, or deadline — shown side-by-side without auto-resolution)
   3. `unavailable`
   4. `stale` (last reviewed > 120 days ago OR open/extended past effective deadline)
   5. `review_due_soon` (last reviewed 91–120 days ago, or future review timestamp anomaly)
   6. `healthy`

## Privacy-by-Design & Data Separation (`privacy.js`)
- Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`).
- Adds domain-specific redaction for IFSC, UPI, employment-exchange registration IDs, labeled candidate fields, and standalone numeric IDs.
- Keeps three strictly separated layers:
  - `official`: Authority-published notices and statuses.
  - `derived`: Timeline rollups, diffs, health assessments, and conflict alerts (`isOfficialDecision: false`).
  - `community_submitted`: User-submitted observations (`isOfficialRecord: false`, `verified: false`), excluded from public JSON evidence bundles by default and never auto-promoted into official records.
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Editorial Review & Update Process
1. **Observation intake**: Contributors/public users submit discrepancies, sensitive-content flags, or legal-ambiguity flags. Free text is sanitized and auto-redacted; entries land in `pending_review`.
2. **Role-gated human triage** (local preview only — server-side authorization required in production; unknown roles fail closed to `public_viewer`):
   - `public_viewer`: Read timelines, compare versions, export official/derived bundles, submit sanitized observations.
   - `contributor`: Above + view editorial queue.
   - `reviewer`: Above + triage editorial items, escalate conflicts, place legal-ambiguity holds, view non-PII audit log, opt in to export unverified observations.
   - `editor`: Above + run ingestion batches and supersede versions.
   - `maintainer`: Full preview permissions including record archival.
3. **Guarded transitions**: `pending_review` -> `under_review` -> `needs_official_source` / `conflict_escalated` / `legal_ambiguity_hold` / `redacted_and_archived` / `rejected` / `resolved_by_corrigendum` (requires minimum 10-char rationale and, for corrigendum resolution, an approved HTTPS official source URL).
4. **Update cadence**:
   - Active vacancy drives: Weekly check against issuing authority portal during open/extended windows.
   - Corrigenda, employer responses & aggregate selection notices: Within 5 working days of publication.
   - Conflict / legal-ambiguity holds: Held visibly pending verified official clarification; never auto-resolved.
   - Privacy & schema review: Quarterly check on forbidden-key lists, redaction rules, and retention purge schedules.

## Verification
```bash
npx vitest run src/features/districtEmploymentExchangeVacancyAudit/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtEmploymentExchangeVacancyAudit/ src/learn/routes/district-employment-exchange-vacancy-audit.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtEmploymentExchangeVacancyAudit/ src/learn/routes/district-employment-exchange-vacancy-audit.js
npm run build
```
