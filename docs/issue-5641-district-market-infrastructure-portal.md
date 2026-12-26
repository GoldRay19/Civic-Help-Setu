# Public District Agricultural Market Infrastructure Grant and Completion Verification Portal (`#5641`)

## Overview
- **Issue**: `#5641` — `[NSOC26][level3][feature] Public District Agricultural Market Infrastructure Grant and Completion Verification Portal`
- **Route**: `/learn/district-market-infrastructure-portal` (auto-discovered via [`src/learn/routes/district-market-infrastructure-portal.js`](../src/learn/routes/district-market-infrastructure-portal.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or locale files)
- **Feature Module**: [`src/features/districtMarketInfrastructurePortal/`](../src/features/districtMarketInfrastructurePortal/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- **Funding ≠ Completion**: grant sanction and fund release records never imply tender award, physical completion, or official public opening.
- Missing lifecycle documents (grant order, tender document, work milestone, completion record, official opening notice) are explicitly marked `unavailable` rather than inferred or fabricated.

## Versioned Schemas (`schemas.js`, v1.0.0)
All six required entity types share version metadata (`schemaVersion`), explicit data layer separation (`dataLayer`: `official`, `derived`, or `public_submission`), and complete provenance (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`, `retrievalStatus`, `supersededBy`):

| Entity | Purpose |
| --- | --- |
| `authority` | Central/state agricultural marketing, procurement, or funding authority with HTTPS `.gov.in`/`.nic.in` portal URL and public grievance channel |
| `service` | Grant scheme, procurement stream, or completion disclosure category and escalation office |
| `project` | Versioned infrastructure project keeping `fundingStage` and `completionStage` strictly distinct, plus `logicalSeriesId` and `archivedHistory` |
| `location` | District agricultural market yard, cold storage, grading shed, assaying lab, or rural haat metadata |
| `document` | Grant orders, fund release orders, tender documents, work milestones, completion records, official opening notices, corrigenda, and suspension notices |
| `status` | Explicit linked status entry referencing supporting official document IDs and `availabilityBasis` (`isOfficialFinding: false`) |

### Schema Version Evolution
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records to `1.0.0`, splitting combined `stage` into distinct `fundingStage` / `completionStage`, wrapping flat provenance fields into structured `provenance`, normalizing `layer` → `dataLayer`, and stamping `migratedFromVersion: '0.9.0'`.
- `diffRecordVersions()` computes deterministic field-level changes (including nested `provenance.*`) between historical revisions.

## Data Layer Separation
1. **`official`**: Records citing HTTPS `.gov.in` / `.nic.in` portals with publication date, retrieval timestamp, review date, and semantic document version.
2. **`derived`**: Cross-source conflict alerts, source-health classifications, funding-vs-completion gap assessments, chronological timelines, version diffs, KPI summary counts, and traceability audits.
3. **`public_submission`**: Sanitized citizen correction requests queued for role-based editorial review (`isOfficialFinding: false`, `verifiedFinding: false`); never mutates official records directly.

## Validated Ingestion, Deduplication & Source Health (`ingestion.js`)
- Validates required fields for all 6 entities, ISO-8601 dates/timestamps, timestamp ordering (`retrievedAt >= publishedAt`), semantic versions, HTTPS `.gov.in`/`.nic.in` URLs for `official` records, PII key rejection, and out-of-scope certification key rejection.
- Deduplicates exact duplicates via `computeRecordDedupeKey()` and `computeContentFingerprint()`.
- Preserves historical revisions in `archivedHistory` (`retrievalStatus: 'archived'`, `supersededBy`) when substantive changes arrive for an existing `logicalSeriesId`.
- Source-health classification (priority order):
  - **Missing Provenance**: Missing/invalid required dates, semantic version, or official HTTPS government URL.
  - **Conflicting Records**: Active official documents disagree on `reportedAmountInr` or `reportedCompletionStage` (surfaced without auto-resolution).
  - **Source Unavailable**: Source link returned unavailable/withdrawn at last health check; prior snapshot and retrieval timestamp retained.
  - **Stale (>180d)**: Last reviewed more than 180 days ago.
  - **Review Due Soon**: Reviewed 121–180 days ago (or future review date anomaly).
  - **Healthy**: Verified within the 120-day review window.

## Role-Based Editorial Review & Privacy Safeguards (`privacy.js`)
- Least-privilege role matrix (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read public records, compare versions, export official/derived references, submit sanitized public corrections.
  - `contributor`: Above + view correction queue.
  - `reviewer`: Above + triage (`under_review`, `needs_evidence`, `rejected`), verify (`verified_for_draft`), and inspect editorial audit trail.
  - `editor`: Above + `publish_overlay`, `run_ingestion_batch`, `supersede_version`, and opt-in export of unverified public submissions.
  - `maintainer`: Full permissions including `archive_record`.
- **Production note**: The UI role selector is strictly a client-side permission-boundary preview. Production deployments must enforce authorization from server-verified identity claims.
- **Privacy redaction**: Automatically masks emails, Aadhaar numbers, PANs, IFSC codes, Indian phone numbers, long numeric account/ID strings, credentials, and honorific-prefixed personal names in submissions and review notes.
- **Export safety**: JSON exports exclude unverified public submissions by default and recursively strip forbidden PII/out-of-scope keys; CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Update Frequency
- **Grant Orders & Revised Sanctions**: Bi-weekly reconciliation against central and state marketing portals.
- **Tender Notices & Corrigenda**: Weekly tracking via eProcure and state tender bulletins.
- **Work Milestone & Progress Notes**: Monthly review (warning at 120 days, stale at >180 days).
- **Completion Records & Opening Notices**: Event-driven within 5 working days of publication; missing notices stay marked `unavailable`.
- **Source-Health & Link Integrity Checks**: Weekly HTTPS availability and provenance audit.
- **Public Correction Queue Triage**: Target 7 working days for submissions citing verifiable public notices.

## Source Limitations
- Grant sanction, fund release, tender award, physical completion, and public opening notices are published by separate departments on different schedules; one stage never establishes another.
- Illustrative catalog entries demonstrate the versioned public-record schema using authentic government portal references; always verify live records directly on the linked `.gov.in` / `.nic.in` portals.
- Missing documents mean no verified official record is linked here — not that a grant or facility does or does not exist.
- Conflicting official notices remain visibly flagged side-by-side without automatic resolution.
- Browser preview stores queued corrections and sandbox ingestions locally (`localStorage` with automatic in-memory fallback); nothing is transmitted remotely.

## Maintenance Ownership
- **Primary Maintainers**: Civic-Help-Setu Public Agricultural Infrastructure Transparency Working Group
- **Editorial Review Role**: Designated Market Infrastructure Record Reviewer
- **Schema Steward**: Civic Data Schema Working Group
- **Escalation Channel**: Repository Issue Tracker (label: `district-market-infrastructure-portal`) referencing public project/grant IDs only
- **Backup Audit Cadence**: Quarterly schema, link-health, and access-boundary audit

## Verification
```bash
npx vitest run src/features/districtMarketInfrastructurePortal/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtMarketInfrastructurePortal/ src/learn/routes/district-market-infrastructure-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtMarketInfrastructurePortal/ src/learn/routes/district-market-infrastructure-portal.js
npm run build
```
