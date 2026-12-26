# Public Municipal Public Housing Common Area Repair Contract & Resident Notice Tracker (`#5645`)

## Overview
- **Issue**: `#5645` — `[NSOC26][level3][feature] Public Municipal Public Housing Common Area Repair Contract and Resident Notice Tracker`
- **Route**: `/learn/public-housing-repair-tracker` (auto-discovered via [`src/learn/routes/public-housing-repair-tracker.js`](../src/learn/routes/public-housing-repair-tracker.js); zero edits to `src/App.jsx`)
- **Feature Module**: [`src/features/publicHousingRepairTracker/`](../src/features/publicHousingRepairTracker/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- **Public common-area facilities only**: lifts, stairwells, overhead water tanks, terrace waterproofing, fire risers, electrical risers, drainage, and accessibility ramps.
- **No resident identities or private unit details** (flat/apartment/unit/door/room numbers, resident/allottee names, phone numbers, emails, Aadhaar, PAN, tokens, or file uploads).
- **Reported defects are never treated as verified findings** (`dataLayer: 'public_submission'`, `isOfficialFinding: false`, `verifiedFinding: false`).

## Versioned Schemas (`schemas.js`, v1.0.0)
All six entity types share version metadata (`schemaVersion`), a mandatory `dataLayer` (`official`, `derived`, or `public_submission`), and explicit provenance (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`):

| Entity | Purpose |
| --- | --- |
| `authority` | Issuing municipal/state housing authority, official HTTPS `.gov.in`/`.nic.in` portal URL, and grievance channel |
| `service` | Common-area repair notice standard, category, escalation office, and grievance route |
| `project` | Versioned repair work order (contractor name/registration, approved outlay, start/completion dates, lifecycle status, `logicalSeriesId`) |
| `location` | Public housing block/estate strictly scoped to `facilityScope: 'public_common_area'` |
| `document` | Resident notices, repair contracts, work orders, amendments, inspection records, completion memos, service updates, and grievance circulars |
| `status` | Lifecycle status, source-health state, and explicit `isOfficialFinding` indicator |

### Schema Version Evolution
- `migrateRecordToCurrentVersion()` upgrades `0.9.0` records cleanly to `1.0.0` while recording `migratedFromVersion`.
- `diffRecordVersions()` computes field-level changes (including nested `provenance.*` diffs) between record revisions.

## Data Layer Separation
1. **`official`**: Records citing HTTPS `.gov.in` / `.nic.in` official portals with complete provenance and review dates.
2. **`derived`**: Cross-source conflict alerts, source-health evaluations, housing-block timeline links, version diffs, and traceability audit reports.
3. **`public_submission`**: Sanitized citizen correction requests and unverified common-area defect reports queued for editorial review; never mutates official records directly.

## Validated Ingestion, Deduplication & Source Health (`ingestion.js`)
- Validates required fields for all 6 entities, ISO dates/timestamps, timestamp ordering (`retrievedAt >= publishedAt`), semantic versions, HTTPS `.gov.in`/`.nic.in` URLs for official data, privacy boundaries, and out-of-scope certification keys.
- Deduplicates exact duplicates using `computeRecordDedupeKey()` + `computeContentFingerprint()` while **preserving historical versions**.
- Source-health classification:
  - **Healthy**: Verified within the 120-day review window.
  - **Review Warning**: 121–180 days since `reviewedAt`.
  - **Stale**: Older than 180 days since `reviewedAt`.
  - **Conflicting**: Active official documents/projects in the same block/series disagree on budget, planned completion date, or contractor name.
  - **Unavailable**: Source document unreachable/withdrawn at last retrieval; prior verified snapshot remains visible.
  - **Missing Provenance**: Missing required dates, version, or official government URL.

## Role-Based Editorial Review & Privacy Safeguards (`privacy.js`)
- Least-privilege role matrix (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read public records, compare versions, export official references, submit sanitized corrections.
  - `contributor`: Above + view correction queue.
  - `reviewer`: Above + triage (`under_review`, `needs_evidence`, `rejected`), verify (`verified_for_draft`), and inspect audit trail.
  - `editor`: Above + `publish_overlay`, `run_ingestion_batch`, `supersede_version`, and opt-in export of unverified submissions.
  - `maintainer`: Full permissions including `archive_record`.
- **Production note**: The UI role selector is strictly a client-side permission boundary preview. Production deployments must enforce authorization from server-verified identity claims.
- **Privacy redaction**: Automatically strips/redacts credentials, emails, Aadhaar-format numbers, PANs, phone numbers, private flat/unit/door/room numbers, honorific-prefixed names, and long numeric IDs from free-text submissions and review notes.
- **Export safety**: CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON exports exclude unverified public submissions by default and strip private fields.

## Update Frequency
- **Resident Notices & Service Updates**: Event-driven within 3 working days of public board or portal notice publication.
- **Repair Contracts & Work Order Amendments**: Bi-weekly reconciliation against municipal / housing board e-procurement portals.
- **Inspection & Completion Records**: Monthly check; warning after 120 days, stale flag after 180 days.
- **Source Health & Link Integrity Checks**: Weekly URL availability and provenance validation.
- **Public Correction Queue Triage**: Target 7 working days for submissions citing verifiable public notices or portals.

## Source Limitations
- Housing boards publish notices across notice boards, scanned PDF circulars, and procurement portals that update on different schedules.
- Contract completion dates represent scheduled milestones from published work orders, not live site attendance or guaranteed physical handover.
- Illustrative catalog entries demonstrate the versioned public-facility schema; they are not official accreditations, compliance certifications, or legal decisions.
- Public submissions report perceived issues or record discrepancies and are never treated as verified official inspection findings.
- Unavailable source URLs retain the last verified snapshot with explicit availability notices and original retrieval timestamps.
- Browser preview stores queued submissions locally (`localStorage` with automatic in-memory fallback); nothing is transmitted remotely.

## Maintenance Ownership
- **Primary Module Maintainers**: Civic-Help-Setu Public Works & Housing Transparency Working Group
- **Editorial Review Role**: Designated Public Housing Notice Reviewer
- **Schema & Version Steward**: Civic Data Schema Working Group
- **Escalation Channel**: Repository Issue Tracker (`housing-repair-tracker` label) referencing public work order numbers only

## Verification
```bash
npx vitest run src/features/publicHousingRepairTracker/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicHousingRepairTracker/ src/learn/routes/public-housing-repair-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicHousingRepairTracker/ src/learn/routes/public-housing-repair-tracker.js
npm run build
```
