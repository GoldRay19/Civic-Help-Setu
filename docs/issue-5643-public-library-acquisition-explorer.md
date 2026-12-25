# Public District Public Library Collection Development and Acquisition Disclosure Explorer (`#5643`)

## Overview
- **Issue**: `#5643` — `[NSOC26][level3][feature] Public District Public Library Collection Development and Acquisition Disclosure Explorer`
- **Route**: `/learn/public-library-acquisition-explorer` (auto-discovered via [`src/learn/routes/public-library-acquisition-explorer.js`](../src/learn/routes/public-library-acquisition-explorer.js); zero edits to `src/App.jsx` or shared registries)
- **Feature Module**: [`src/features/libraryAcquisitionExplorer/`](../src/features/libraryAcquisitionExplorer/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official accreditation, compliance certification, legal decision, or automatic government transaction.
- **User suggestions are strictly separated from acquisition decisions**: public submissions never live in the official layer and can never carry `isOfficialDecision: true`.
- **Zero personal reading history collected**: borrowing/reading history, patron IDs, library card numbers, emails, phone numbers, Aadhaar, PAN, credentials, and honorific-prefixed names are rejected at ingestion and redacted in public correction submissions.
- Tracks **public district libraries only** (`facilityScope: 'public_district_library'`).

## Versioned Schemas (`schemas.js`, v1.0.0)
All six entity types share version metadata (`schemaVersion`), explicit data-layer separation (`dataLayer`: `official`, `derived`, or `public_submission`), and complete provenance (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`):

| Entity | Purpose |
| --- | --- |
| `authority` | Statutory board, state library directorate, or national foundation with official HTTPS portal URL and grievance channel |
| `service` | Collection policy, acquisition notice, or budget/catalogue disclosure standard and escalation office |
| `project` | Annual collection acquisition cycle with approved budget, fiscal year, decision status, and `isUserSuggestion: false` enforcement for official records |
| `location` | Public district library strictly scoped to `facilityScope: 'public_district_library'` and public OPAC URL |
| `document` | Collection policies, acquisition notices, approved budgets, catalogue updates, procurement circulars, amendments, and annual reports |
| `status` | Official cycle status linking supporting document IDs, `sourceHealth`, and `isOfficialDecision` flag |

### Schema Version Evolution
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records cleanly to `1.0.0` while recording `migratedFromVersion` and normalizing flat provenance fields.
- `diffRecordVersions()` computes field-level changes (including nested `provenance.*` diffs) between archived and current revisions.

## Data Layer Separation
1. **`official`**: Records citing HTTPS official government/statutory library portals (`.gov.in`, `.nic.in`, `.ac.in`, allowlisted statutory library domains) with complete publication, retrieval, and review timestamps plus semantic document versions.
2. **`derived`**: Cross-source conflict alerts, source-health evaluations, staleness notices, traceability audits, and summary aggregates (`isOfficialDecision: false`).
3. **`public_submission`**: Sanitized citizen correction requests and community collection observations queued for role-based editorial review (`isOfficialDecision: false`, `verifiedFinding: false`); never mutates official records directly.

## Validated Ingestion, Deduplication & Source Health (`ingestion.js`)
- Validates required fields for all 6 entities, ISO dates/timestamps, timestamp ordering (`retrievedAt >= publishedAt`), semantic versions, HTTPS official URLs for `official` records, forbidden reading-history/PII keys, and out-of-scope certification keys.
- Deduplicates exact duplicates using `computeRecordDedupeKey()` + `computeContentFingerprint()` while preserving previous substantive revisions inside `archivedHistory`.
- Source-health classification:
  - **Healthy**: Verified within 120 days of `reviewedAt`.
  - **Review Warning**: 121–180 days since `reviewedAt`.
  - **Stale**: Older than 180 days since `reviewedAt`.
  - **Conflicting**: Active official budget disclosures for the same library & fiscal year report different totals, or active documents in the same `logicalSeriesId` disagree on `declaredDecisionStatus`.
  - **Unavailable**: Source document unreachable or withdrawn; prior verified snapshot remains visible with original retrieval date.
  - **Missing Provenance**: Missing required dates, semantic version, or verified official URL.

## Role-Based Editorial Review & Privacy Safeguards (`privacy.js`)
- Least-privilege role matrix (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read public records, compare versions, export official references, submit sanitized corrections.
  - `contributor`: Above + view correction queue.
  - `reviewer`: Above + triage (`under_review`, `needs_evidence`, `rejected`), verify (`verified_for_draft`), and inspect audit trail.
  - `editor`: Above + `publish_overlay`, `run_ingestion_batch`, `supersede_version`, and opt-in export of unverified submissions.
  - `maintainer`: Full permissions including `archive_record`.
- **Production note**: The UI role selector is strictly a client-side permission boundary preview. Production deployments must enforce authorization using server-verified identity claims.
- **Privacy redaction**: Automatically strips/redacts reading history phrases, library card/patron/membership IDs, emails, Aadhaar-format numbers, PANs, phone numbers, credentials, honorific names, and long numeric IDs.
- **Export safety**: CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); JSON and Markdown citation exports exclude unverified public submissions by default and recursively strip forbidden keys.

## Update Frequency
- **Collection Development Policies**: Annually + within 15 working days of board revision.
- **Public Acquisition Notices**: Event-driven (at least 21 calendar days prior to close).
- **Approved Book Budgets**: Post-sanction and whenever supplementary addenda are published.
- **New Catalogue Updates**: Quarterly reconciliation against public OPAC feeds.
- **Source Health & Link Integrity Checks**: Weekly HTTPS reachability and provenance audit.
- **Public Correction Queue Triage**: Target 7 working days SLA.

## Source Limitations
- Library boards, state directorates, and OPAC feeds update on independent schedules; sanction dates do not guarantee catalogue publication.
- Supplementary budget sheets can appear without explicit supersession clauses and are flagged as `Conflicting` until reconciled via official corrigendum.
- Unavailable source PDFs retain their last verified snapshot with an explicit `Unavailable` badge and original retrieval date.
- Illustrative catalog entries demonstrate the versioned schema and should be verified directly on the linked official portals.
- Browser preview persists queued submissions and review state locally (`localStorage` with in-memory fallback); no personal data is transmitted remotely.

## Maintenance Ownership
- **Primary Module Maintainers**: Civic-Help-Setu Public Knowledge & Library Transparency Working Group
- **Editorial Review Role**: Designated District Library Disclosure Reviewer
- **Schema Steward**: Civic Data Schema Working Group (`v1.0.0`)
- **Escalation Channel**: Repository Issue Tracker (`library-acquisition-explorer` label) referencing public record IDs only
- **Backup Review Cadence**: Quarterly schema and source-link audit aligned with fiscal year book-grant cycles

## Verification
```bash
npx vitest run src/features/libraryAcquisitionExplorer/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/libraryAcquisitionExplorer/ src/learn/routes/public-library-acquisition-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/libraryAcquisitionExplorer/ src/learn/routes/public-library-acquisition-explorer.js
npm run build
```
