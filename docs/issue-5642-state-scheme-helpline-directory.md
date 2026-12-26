# Public State Government Scheme Helpline Quality & Contact Change History Directory (`#5642`)

## Overview
- **Issue**: `#5642` — `[NSOC26][level3][feature] Public State Government Scheme Helpline Quality and Contact Change History Directory`
- **Route**: `/learn/state-scheme-helpline-directory` (auto-discovered via [`src/learn/routes/state-scheme-helpline-directory.js`](../src/learn/routes/state-scheme-helpline-directory.js); zero edits to `src/App.jsx` or shared registries)
- **Feature Module**: [`src/features/stateSchemeHelplineDirectory/`](../src/features/stateSchemeHelplineDirectory/)
- **Schema Version**: `1.0.0` (supports migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- **Official-source-only display**: helpline numbers appear only when backed by validated HTTPS `.gov.in` / `.nic.in` provenance inside the `official` data layer.
- **Changed and withdrawn numbers are archived**: superseded numbers are retained with circular references, effective dates, and explicit warnings rather than silently deleted.
- **No unverified crowd-sourced number is promoted**: public submissions remain strictly isolated in `public_submission` with `isOfficialNumber: false`. Promotion requires an `editor` or `maintainer` role **and** an attached official government document reference.

## Versioned Schemas (`schemas.js`, v1.0.0)
All six required entity types share `id`, `entityType`, `schemaVersion`, `dataLayer`, and nested `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`):

| Entity | Purpose |
| --- | --- |
| `authority` | State department, directorate, or statutory body with official HTTPS portal URL |
| `service` | Versioned official scheme helpline listing with lifecycle (`active`, `changed`, `withdrawn`, `suspended`), effective dates, replacement links, and `archivedHistory` |
| `project` | Government scheme programme or helpline consolidation initiative |
| `location` | State/division/district geographic coverage scope |
| `document` | Official helpline directory snapshot, change circular, withdrawal notice, or corrigendum |
| `status` | Verification and source-health record linking supporting document IDs and review dates |

### Schema Migration & Version Diffs
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` flat records to `1.0.0` without silently promoting non-official or crowd-sourced records into `official`.
- `diffRecordVersions()` computes deterministic field-level diffs (including nested `provenance.*`) for timeline inspection and audit trails.

## Data-Layer Separation
1. **`official`**: Validated source records referencing HTTPS `.gov.in` / `.nic.in` portals with complete publication, retrieval, and review timestamps plus semantic document versions.
2. **`derived`**: Cross-source conflict alerts, staleness notices, version diffs, and health evaluations (`isOfficialNumber: false`).
3. **`public_submission`**: Sanitized citizen correction reports queued for editorial review (`isOfficialNumber: false`, `verifiedFinding: false`).

## Validated Ingestion, Deduplication & Source-Health Checks (`ingestion.js`)
- Validates all 6 entity schemas, ISO dates, timestamp ordering (`retrievedAt >= publishedAt`, `effectiveTo >= effectiveFrom`), semantic versions, helpline format, official HTTPS domain allowlist, forbidden PII/credential/upload keys, and out-of-scope certification keys.
- Rejects crowd-sourced records attempting to enter `official`, and rejects non-official records carrying `isOfficialNumber: true`.
- Deduplicates exact duplicates using `computeRecordDedupeKey()` + `computeContentFingerprint()` while archiving prior substantive versions inside `archivedHistory`.
- Source-health classification:
  - **Healthy**: Verified within 120 days of `reviewedAt`.
  - **Review Warning**: 121–180 days since `reviewedAt`.
  - **Stale**: Older than 180 days since `reviewedAt`.
  - **Conflicting**: Multiple active official listings in the same logical series disagree on helpline number, toll-free status, or operating hours without a supersession link.
  - **Unavailable**: Source document unreachable; prior verified snapshot remains visible with original retrieval timestamp.
  - **Missing Provenance**: Missing required dates, semantic version, or official HTTPS URL.

## Role-Based Editorial Review & Privacy Safeguards (`privacy.js`)
- Least-privilege role matrix (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read official directory, compare versions, export official references, submit sanitized corrections.
  - `contributor`: Above + view unverified correction queue.
  - `reviewer`: Above + triage (`mark_under_review`, `needs_evidence`, `reject`), `verify_for_draft`, view audit trail.
  - `editor`: Above + `run_ingestion_batch`, `promote_official_update` (official document ref mandatory), `supersede_version`, opt-in export of unverified queue.
  - `maintainer`: Full permissions including `archive_record`.
- **Production note**: The UI role selector is strictly a client-side permission boundary preview. Production deployments must enforce authorization from server-verified identity claims.
- **Privacy redaction**: Automatically redacts credentials/OTPs/tokens, email addresses, Aadhaar-format 12-digit IDs, PANs, personal mobile numbers, honorific-prefixed names, long numeric IDs, and unverified phone numbers inside public correction submissions.
- **Export safety**: CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON exports exclude unverified public submissions by default and recursively strip forbidden keys.

## Update Frequency
- **Active Official Helpline Listings**: Quarterly review (90–120 days) + event-driven check upon circular publication. Warning after 120 days; stale after 180 days.
- **Change Circulars & Withdrawal Notices**: Within 5 working days of official portal release. Superseded numbers are archived — never deleted.
- **Source Health & Reachability Checks**: Weekly HTTPS link and metadata validation.
- **Public Correction Queue Triage**: Target 7 working days SLA.

## Source Limitations
- State portals update contact pages, FAQs, and PDF circulars on independent schedules; a newly published circular may lag across linked HTML pages.
- Unreachable source PDFs remain visibly marked `Unavailable` while preserving the last verified snapshot and its original retrieval timestamp.
- Seed catalog entries illustrate the versioned provenance model and should be confirmed directly against the linked official `.gov.in` / `.nic.in` portals before dialing.
- Browser preview persists local workflow edits in `localStorage` (with in-memory fallback); no personal data is transmitted remotely.

## Maintenance Ownership
- **Primary Maintainers**: Civic-Help-Setu Helpline Provenance & Public Contacts Working Group
- **Editorial Review Role**: Designated State Scheme Helpline Reviewer
- **Schema Owner**: Civic Data Schema Working Group (`v1.0.0`)
- **Escalation Channel**: Public Corrections tab or repository issue tracker referencing public record IDs only
- **Backup Audit Cadence**: Quarterly full-catalog provenance and broken-link audit

## Verification
```bash
npx vitest run src/features/stateSchemeHelplineDirectory/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateSchemeHelplineDirectory/ src/learn/routes/state-scheme-helpline-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateSchemeHelplineDirectory/ src/learn/routes/state-scheme-helpline-directory.js
npm run build
```
