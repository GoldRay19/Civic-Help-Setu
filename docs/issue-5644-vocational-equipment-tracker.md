# Public Government Vocational Training Equipment Procurement and Commissioning Tracker (`#5644`)

## Overview
- **Issue**: `#5644` — `[NSOC26][level3][feature] Public Government Vocational Training Equipment Procurement and Commissioning Tracker`
- **Route**: `/learn/vocational-equipment-tracker` (auto-discovered via [`src/learn/routes/vocational-equipment-tracker.js`](../src/learn/routes/vocational-equipment-tracker.js); zero edits to `src/App.jsx`)
- **Feature Module**: [`src/features/vocationalEquipmentTracker/`](../src/features/vocationalEquipmentTracker/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- Tracks **public government vocational training labs and workshops only** (`facilityScope: 'public_training_lab'`).
- **Excludes all learner personal data** (learner names, roll numbers, trainee/enrollment IDs, attendance, assessment marks, Aadhaar, PAN, emails, phone numbers, credentials, or file uploads).
- **Procurement ≠ operational availability**: contract awards and delivery records never establish that equipment is installed, commissioned, or open for learner batches.

## Versioned Schemas (`schemas.js`, v1.0.0)
All six entity types share version metadata (`schemaVersion`), explicit data layer separation (`dataLayer`: `official`, `derived`, or `public_submission`), and complete provenance (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`):

| Entity | Purpose |
| --- | --- |
| `authority` | National/state vocational training authority, HTTPS `.gov.in`/`.nic.in` portal URL, and public grievance channel |
| `service` | Trade-cluster equipment procurement and commissioning notice standard plus escalation office |
| `project` | Versioned equipment package keeping `procurementStatus` and `operationalStatus` strictly distinct (`sanctionedQuantity`, `installedQuantity`, `commissionedQuantity`, `awardValueInr`, `vendorName`, `logicalSeriesId`) |
| `location` | Public government ITI / NSTI training workshop strictly scoped to `facilityScope: 'public_training_lab'` |
| `document` | Procurement awards, delivery records, installation certificates, commissioning records, maintenance/AMC schedules, course-lab availability notices, amendments, and corrigenda |
| `status` | Explicit status record linking supporting official document IDs, `sourceHealth`, `availabilityBasis`, and `isOfficialFinding` |

### Schema Version Evolution
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records cleanly to `1.0.0` while recording `migratedFromVersion`.
- `diffRecordVersions()` computes field-level changes (including nested `provenance.*` diffs) between historical revisions.

## Data Layer Separation
1. **`official`**: Records citing HTTPS `.gov.in` / `.nic.in` official portals with complete publication, retrieval, review dates, and semantic document versions.
2. **`derived`**: Cross-source conflict alerts, source-health evaluations, procurement-vs-operational gap detection, chronological timelines, version diffs, summary counts, and traceability audits.
3. **`public_submission`**: Sanitized citizen correction requests queued for role-based editorial review (`isOfficialFinding: false`, `verifiedFinding: false`); never mutates official records directly.

## Validated Ingestion, Deduplication & Source Health (`ingestion.js`)
- Validates required fields for all 6 entities, ISO dates/timestamps, timestamp ordering (`retrievedAt >= publishedAt`), semantic versions, HTTPS `.gov.in`/`.nic.in` URLs for `official` records, learner PII rejection, and out-of-scope certification key rejection.
- Deduplicates exact duplicates using `computeRecordDedupeKey()` + `computeContentFingerprint()` while preserving historical revisions in `archivedHistory` when substantive content changes.
- Source-health classification:
  - **Healthy**: Verified within the 120-day review window.
  - **Review Warning**: 121–180 days since `reviewedAt`.
  - **Stale**: Older than 180 days since `reviewedAt`.
  - **Conflicting**: Active official commissioning / course-lab availability documents disagree on `operationalStatus` or `commissionedQuantity` (or award value / vendor name across official records).
  - **Unavailable**: Source document unreachable or withdrawn at last health check; prior verified snapshot remains visible.
  - **Missing Provenance**: Missing required dates, semantic version, or official government URL.

## Role-Based Editorial Review & Privacy Safeguards (`privacy.js`)
- Least-privilege role matrix (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read public records, compare versions, export official references, submit sanitized corrections.
  - `contributor`: Above + view correction queue.
  - `reviewer`: Above + triage (`under_review`, `needs_evidence`, `rejected`), verify (`verified_for_draft`), and inspect audit trail.
  - `editor`: Above + `publish_overlay`, `run_ingestion_batch`, `supersede_version`, and opt-in export of unverified submissions.
  - `maintainer`: Full permissions including `archive_record`.
- **Production note**: The UI role selector is strictly a client-side permission boundary preview. Production deployments must enforce authorization from server-verified identity claims.
- **Privacy redaction**: Automatically strips/redacts emails, Aadhaar-format numbers, PANs, phone numbers, learner/roll/enrollment/trainee IDs, credentials, honorific-prefixed names, and long numeric IDs from free-text submissions and review notes.
- **Export safety**: CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON exports exclude unverified public submissions by default and recursively strip forbidden learner PII keys.

## Update Frequency
- **Procurement Awards & Corrigenda**: Bi-weekly reconciliation against GeM / eProcure / state directorate portals.
- **Delivery & Installation Certificates**: Monthly check; warning after 120 days, stale flag after 180 days.
- **Commissioning & Course-Lab Availability Notices**: Event-driven within 5 working days of notice publication.
- **Maintenance / AMC Schedules**: Quarterly review of calibration and warranty hold windows.
- **Source Health & Link Integrity Checks**: Weekly HTTPS availability and provenance audit.
- **Public Correction Queue Triage**: Target 7 working days for submissions citing verifiable public notices.

## Source Limitations
- Procurement portals, institute notice boards, and state directorate PDFs update on different schedules; award dates do not guarantee delivery or commissioning.
- Equipment marked delivered or installed may remain unavailable for learner batches due to electrical works, safety certification, calibration, or staffing.
- Unavailable source URLs retain the last verified snapshot with an explicit `Source Unavailable` badge and original retrieval timestamp.
- Illustrative catalog entries demonstrate the versioned public-record schema and should be verified directly on the linked official portals.
- Public submissions are unverified observations and never alter official records without role-gated editorial review.
- Browser preview stores queued submissions locally (`localStorage` with automatic in-memory fallback); nothing is transmitted remotely.

## Maintenance Ownership
- **Primary Module Maintainers**: Civic-Help-Setu Public Infrastructure & Skills Transparency Working Group
- **Editorial Review Role**: Designated Vocational Equipment Record Reviewer
- **Schema & Version Steward**: Civic Data Schema Working Group
- **Escalation Channel**: Repository Issue Tracker (`vocational-equipment-tracker` label) referencing public tender/package IDs only
- **Backup Review Cadence**: Quarterly schema and source-link audit prior to major academic intake cycles

## Verification
```bash
npx vitest run src/features/vocationalEquipmentTracker/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/vocationalEquipmentTracker/ src/learn/routes/vocational-equipment-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/vocationalEquipmentTracker/ src/learn/routes/vocational-equipment-tracker.js
npm run build
```
