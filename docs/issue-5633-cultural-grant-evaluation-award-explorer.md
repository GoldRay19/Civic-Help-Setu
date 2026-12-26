# Public State Cultural Grant Application Evaluation Criteria and Award Disclosure Explorer (`#5633`)

## Overview
- **Issue**: `#5633` — `[NSOC26][level3][feature] Public State Cultural Grant Application Evaluation Criteria and Award Disclosure Explorer`
- **Route**: `/learn/cultural-grant-evaluation-award-explorer` (auto-discovered via [`src/learn/routes/cultural-grant-evaluation-award-explorer.js`](../src/learn/routes/cultural-grant-evaluation-award-explorer.js); zero edits to shared files such as `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*.json`)
- **Feature Module**: [`src/features/culturalGrantExplorer/`](../src/features/culturalGrantExplorer/)
- **Schema Version**: `1.0.0` (with forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Provides **no** official certification, **no** legal entitlement decision, and **no** automatic government transaction.
- Infers **no** applicant ranking, merit score, or approval probability.
- Minimizes personal applicant details: award disclosures record institutional aggregates only, and personal applicant fields are rejected at ingestion and redacted at submission intake.

## Normalized Versioned Data Models (`schemas.js`, v1.0.0)
All five normalized entity types carry `schemaVersion`, `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `lastVerifiedAt`, `documentVersion`, `retrievalStatus`, `checksumSha256`, `supersededBy`):

| Entity | Purpose |
| --- | --- |
| `authority` | Central ministry, state cultural department, or directorate with official HTTPS `.gov.in`/`.nic.in` portal, RTI portal, and grievance portal URLs |
| `programme` | Cultural grant scheme/programme linking authority, grant category, `locationIds`, and `reportingPeriodIds` |
| `document` | Scheme rules, evaluation criteria rubric, application notice, corrigendum/amendment, aggregate award disclosure, clarification channel, or withdrawal notice |
| `location` | State/national/district coverage metadata (zero residential/applicant addresses) |
| `reportingPeriod` | Financial year / grant cycle with validated `startDate` and `endDate` |

### Version History & Migration
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records (flat provenance fields, legacy `layer` field, aliased entity types) to `1.0.0`, stamping `migratedFromVersion: '0.9.0'`.
- `diffRecordVersions()` produces deterministic, sorted field-level diffs across archived and active versions (including nested `provenance.*` and `criteriaSummary.*`).

## Data Layer Separation
1. **`official`**: Government-issued disclosures citing HTTPS `.gov.in`/`.nic.in` portals with publication date, retrieval timestamp, last-verified date, semantic version, and SHA-256 checksum.
2. **`derived`**: Computed summaries, chronological timelines, comparison tables, version diffs, conflict flags, referential audits, and source-health checks (`isOfficialFinding: false`).
3. **`community_submitted`**: Sanitized correction, contradiction, broken-link, or sensitive-disclosure reports queued for editorial review (`isOfficialFinding: false`, `verifiedFinding: false`); never mutates official records directly.

## Ingestion Validation, Duplicate Detection, Checksums & Source Health (`ingestion.js`)
- Pure-JS FIPS 180-4 SHA-256 (`sha256Hex`, `computeRecordChecksum`, `verifyDocumentChecksum`) verified bit-for-bit against Node's `crypto.createHash('sha256')`.
- Enforces required fields, valid ISO-8601 calendar dates, chronological ordering (`retrievedAt >= publishedAt`, `lastVerifiedAt >= publishedAt`, `endDate >= startDate`), semver format, HTTPS `.gov.in`/`.nic.in` domains for official records, and rejects forbidden personal-applicant or out-of-scope ranking/certification keys.
- Duplicate detection via `computeRecordDedupeKey()` + SHA-256 content fingerprint: exact duplicates are skipped cleanly; mutated payloads reusing an existing version string are rejected with a version-reuse error.
- Newer semver documents sharing a `logicalSeriesId` archive the prior active version inside `archivedHistory` with `retrievalStatus: 'archived'` and `supersededBy`.
- `matchJurisdiction()` matches national (`IN`), state (`IN-MH`), and district-level targets; `validateCrossEntityReferences()` audits foreign-key integrity and authority/location jurisdiction alignment.
- Priority-ordered source-health monitoring (`evaluateSourceHealth`):
  1. `missing_provenance`
  2. `checksum_mismatch`
  3. `conflicting` (side-by-side flags when active official documents disagree on `totalWeightPercent`, `totalAwardAmountInr`, `awardedCount`, or `applicationDeadline`)
  4. `unavailable` (`retrievalStatus` is `unavailable` or `withdrawn`)
  5. `stale` (last verified >180 days ago)
  6. `review_due_soon` (last verified 121–180 days ago or future date anomaly)
  7. `healthy` (last verified within 120 days)

## Privacy, Security & Retention (`privacy.js`)
- **Role-based editorial review (fail-closed to `public_viewer`)**:
  - `public_viewer`: Browse, compare, verify provenance, export official/derived records, submit sanitized corrections.
  - `contributor`: Above + view sanitized editorial review queue.
  - `reviewer`: Above + triage contradictions & sensitive disclosures (`under_review`, `needs_evidence`, `flagged_sensitive`, `verified_for_draft`, `rejected`, `redacted_and_closed`) and view audit logs.
  - `editor`: Above + run batch ingestion, supersede versions, and opt-in export of unverified community submissions.
  - `maintainer`: Full preview permissions including archiving records.
  - *Production note*: The UI role selector is a client-side boundary preview only; production systems must enforce authorization from server-verified identity claims.
- **PII minimization & redaction**: `redactSensitiveText()` masks emails, Aadhaar, PAN, IFSC, UPI IDs, Indian phone numbers, bank account numbers, bearer/API tokens, long numeric IDs, labeled applicant identities, and honorific-prefixed names. `detectSensitiveDisclosureSignals()` automatically routes flagged submissions to `flagged_sensitive`.
- **Safe exports**: JSON exports recursively strip forbidden PII/out-of-scope keys and omit unverified community submissions by default; CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Retention**:
  - Browser sandbox state stays local (`localStorage` with automatic in-memory fallback); nothing is sent remotely.
  - Superseded official document versions remain archived for auditability with SHA-256 checksums.
  - Rejected or sensitive-flagged community drafts should be purged after 90 days in production.
  - Editorial and ingestion audit logs store only roles, record IDs, timestamps, and redacted reasons (recommended production retention: 24 months).

## Maintainer Correction Workflow
1. Contributor submits a sanitized report referencing a public record ID and an HTTPS `.gov.in`/`.nic.in` source URL.
2. Automatic screening flags any sensitive personal data patterns as `flagged_sensitive` and redacts them before storage.
3. Editorial reviewer verifies the official circular, records a redacted note, and transitions the item via allowed workflow states with an immutable audit entry.
4. Confirmed updates are ingested as a new semver version with a new retrieval timestamp and SHA-256 checksum; prior versions move to `archivedHistory`.

## Update Frequency & Source Limitations
- **Scheme Rules**: Quarterly / on Gazette update.
- **Evaluation Criteria & Notices**: Weekly corrigendum & deadline check during open cycles.
- **Award Disclosures**: Event-driven within 7 working days of official publication (aggregate institutional summaries only).
- **Clarification Channels**: Monthly HTTPS link verification.
- **Illustrative data notice**: Seed entries reference real `.gov.in`/`.nic.in` portals to demonstrate the versioned schema, health states, conflict display, and review workflow. Always verify live records directly on the linked official portal.
- Missing or unavailable records indicate no verified source is linked here — never that a grant, criterion, or award does or does not exist.

## Maintenance Ownership
- **Primary Maintainers**: Civic-Help-Setu Cultural Disclosures Working Group
- **Editorial Review Role**: Designated Public Record Editorial Reviewer
- **Schema Steward**: Civic Data Schema Working Group
- **Escalation**: Repository Issue Tracker (label: `cultural-grant-explorer`, public record IDs only — never personal data)

## Verification
```bash
npx vitest run src/features/culturalGrantExplorer/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/culturalGrantExplorer/ src/learn/routes/cultural-grant-evaluation-award-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/culturalGrantExplorer/ src/learn/routes/cultural-grant-evaluation-award-explorer.js
npm run build
```
