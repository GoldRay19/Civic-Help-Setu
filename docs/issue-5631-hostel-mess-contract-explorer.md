# Public State Student Hostel Mess Contract and Food Service Inspection Disclosure (`#5631`)

## Overview
- **Issue**: `#5631` — `[NSOC26][level3][feature] Public State Student Hostel Mess Contract and Food Service Inspection Disclosure`
- **Route**: `/learn/hostel-mess-contract-explorer` (auto-discovered via [`src/learn/routes/hostel-mess-contract-explorer.js`](../src/learn/routes/hostel-mess-contract-explorer.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or locale files)
- **Feature Directory**: [`src/features/hostelMessContractExplorer/`](../src/features/hostelMessContractExplorer/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope & Non-Certification Guarantees
- Provides **no** official certification, legal entitlement decision, hygiene rating/grade, or automatic government transaction.
- **Student identities are never published** (names, roll numbers, room numbers, Aadhaar, PAN, phone, email, IFSC, and long numeric IDs are blocked in schemas and auto-redacted from community/correction drafts).
- Official records, derived comparisons/conflict flags, and community-submitted observations remain strictly separate.

## Normalized Data Models (`models.js`, v1.0.0)
| Collection | Purpose |
| --- | --- |
| `authorities` | State welfare directorates and statutory food-safety bodies with HTTPS `.gov.in`/`.nic.in` portals and grievance channels |
| `locations` | Public hostel facility code, state, district, block, and public address metadata (no resident PII) |
| `assets` | Government hostel / mess programmes with sanctioned capacity and service model |
| `contracts` | Mess contract extracts linking asset, authority, reporting period, daily meal rate, term dates, and source documents |
| `menuObligations` | Published weekly menu schedules, meals/day, calorie targets, and drinking-water clauses |
| `documents` | Contracts, addenda, menu schedules, service standards, inspections, grievance summaries, action notices, corrigenda, and withdrawal notices with `sourceUrl`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `checksum`, and `archivedHistory` |
| `reportingPeriods` | Normalized quarterly/academic reporting periods |
| `inspectionSummaries` | Linked kitchen hygiene and food-safety inspection summaries |
| `grievanceResponses` | Anonymized aggregate grievance counts and authority response summaries |
| `actionNotices` | Show-cause and corrective action notices issued by authorities |
| `communityReports` | Sanitized public/student notes (`provenance: 'community'`, `isOfficialFinding: false`) kept isolated from official records |
| `editorialReviews` | Contradiction, sensitive-disclosure, and correction-workflow items with audit trail |

## Ingestion, Deduplication, Checksums & Source Health (`ingestion.js`)
- **Migration**: Upgrades legacy `0.9.0` records to `1.0.0` via `migrateDocumentToCurrentVersion()`.
- **Validation**: Checks required fields, ISO-8601 dates/timestamps, timestamp ordering (`retrievedAt >= publishedAt`), semantic versions, reporting-period IDs, checksum format (`sha256:` or `fnv1a64:`), HTTPS official URLs, forbidden PII/verdict keys, and unsupported certification language.
- **Checksums**: `computeDocumentChecksum()` uses Web Crypto `SHA-256` when available with deterministic synchronous `fnv1a64:` fallback (`computeContentDigestSync()`).
- **Duplicate Detection & Updates**: `computeRecordDedupeKey()` skips exact duplicates, rejects mutated payloads reusing an existing version string, enforces monotonic semver updates, and archives superseded snapshots in `archivedHistory`.
- **Jurisdiction Matching**: `matchJurisdiction()` matches state, district, block/zone, and programme type with explicit mismatch reasons.
- **Source-Health Priority**: `missing_provenance` → `conflicting` → `unavailable` → `stale` (>180 days) → `review_due_soon` (121–180 days or future date) → `healthy`.

## Privacy, Security, Retention & Correction Workflow (`governance.js`)
- **PII Redaction**: `redactStudentAndPiiText()` masks emails, Aadhaar, PAN, IFSC, phone numbers, roll numbers, room numbers, labeled student/complainant identities, honorific names, and long numeric IDs.
- **Editorial Review**: Least-privilege roles (`public_viewer`, `contributor`, `reviewer`, `editor`, `maintainer`) control triage of contradictions, sensitive disclosures, and corrections. The UI role selector is a client-side permission-boundary demo; production deployments must enforce server-verified auth claims.
- **Correction Workflow**: Users submit corrections referencing a target record ID and optional HTTPS official URL. Submissions containing redacted PII are automatically placed in `held_sensitive`. Reviewers verify against official portals, transition status, and ingest a new semver version without overwriting historical snapshots.
- **Safe Exports**: CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`). JSON exports strip forbidden PII/verdict keys recursively and exclude community reports by default unless explicitly opted in by an Editor/Maintainer.
- **Retention**: Official contract, menu, inspection, and action extracts are retained for active term + 5 years; superseded versions and checksums are retained immutably; browser local drafts persist only in `localStorage` (`civic_help_setu_hostel_mess_explorer_v1`) with in-memory fallback and a one-click reset control.

## Maintainer Operations & Limitations
- **Source Verification Cadence**: Monthly check for active mess contract renewals/addenda; weekly check for inspection bulletins, action notices, and link health; 7-working-day target for correction-queue triage.
- **Known Limitations**: Illustrative catalog data demonstrates the normalized schema and edge states (`healthy`, `conflicting`, `stale`, `unavailable`, `missing_provenance`). Always confirm live obligations directly on linked `.gov.in`/`.nic.in` portals.
- **Local-Only Browser Persistence**: Draft community observations, correction requests, editorial overrides, and sandbox ingestion records are stored locally in the browser and never transmitted externally.

## Verification
```bash
npx vitest run src/features/hostelMessContractExplorer/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/hostelMessContractExplorer/ src/learn/routes/hostel-mess-contract-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/hostelMessContractExplorer/ src/learn/routes/hostel-mess-contract-explorer.js
npm run build
```
