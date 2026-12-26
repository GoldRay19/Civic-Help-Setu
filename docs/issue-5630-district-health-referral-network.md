# Public District Government Health Programme Referral and Diagnostic Network Directory (`#5630`)

## Overview
- **Issue**: `#5630` — `[NSOC26][level3][feature] Public District Government Health Programme Referral and Diagnostic Network Directory`
- **Route**: `/learn/district-health-referral-network` (auto-discovered via [`src/learn/routes/district-health-referral-network.js`](../src/learn/routes/district-health-referral-network.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `firebase/firestore.rules`, or locale files)
- **Feature Directory**: [`src/features/districtHealthReferralNetwork/`](../src/features/districtHealthReferralNetwork/)
- **Schema Version**: `1.0.0` (with forward migration helper from `0.9.0`)

## Non-Diagnostic, Non-Triage & Out-of-Scope Boundaries
- Explains **official published processes only** (facility roles, referral routes, diagnostic service availability, and grievance channels).
- **Never** performs triage, symptom evaluation, clinical guidance, or medical diagnosis.
- **Never** stores personal health information (PHI), patient identities, ABHA/health IDs, prescriptions, or lab results.
- Provides **no** official certification, legal entitlement decision, or automatic government transaction.

## Normalized Data Models (`models.js`, v1.0.0)
| Collection | Purpose |
| --- | --- |
| `authorities` | State/district health societies, missions, and programme directorates with HTTPS `.gov.in` / `.nic.in` portals and helpline references |
| `locations` | Public facility codes, state, district, block, and catchment descriptions (no private addresses or patient data) |
| `assets` | Government health programmes (e.g., JSSK/PMSMA maternal pathway, NTEP diagnostics, Free Diagnostics Initiative, NP-NCD) |
| `facilities` | Primary (AAM/PHC), Secondary (CHC/FRU), Public Diagnostic Hubs/Labs, District Hospitals, and Grievance Desks |
| `referralRoutes` | Ordered step-by-step official referral pathways, paperwork checklists, transport helplines, and published turnaround notes |
| `diagnosticServices` | Modality, availability state (`published_available`, `scheduled_days_only`, `hub_referred`, `temporarily_suspended`, `unknown_missing`), schedule summary, reporting period, and provenance |
| `grievanceChannels` | Facility Rogi Kalyan Samiti / helpdesks, district/state 104 helplines, and CPGRAMS portals |
| `documents` | Official notices, guidelines, charters, corrigenda, and suspension/withdrawal notices preserving `sourceUrl`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `version`, `checksum`, and `archivedHistory` |
| `reportingPeriods` | Normalized quarterly/annual reporting periods |
| `communityReports` | Sanitized community-submitted observations (`provenance: 'community'`, `isOfficialRecord: false`), strictly isolated from official data |
| `editorialReviews` | Contradiction, sensitive-disclosure, and correction-workflow triage records with immutable audit trails |

## Provenance Labels
Every material item in the directory and exports carries one of three visually distinct provenance labels:
1. **`official`** (`Official Published Source`) — Records backed by official government HTTPS circulars/notices with retrieval timestamp, last-verified date, version, and checksum.
2. **`derived`** (`Derived Analysis / Check`) — Computed conflict flags, source-health classifications, timeline aggregations, and side-by-side comparisons. Never presented as an official notice.
3. **`community`** (`Community-Submitted (Unverified)`) — User/public observations queued for editorial verification. Excluded from default JSON/official exports.

## Ingestion Validation, Deduplication, Checksums & Source-Health Monitoring (`ingestion.js`)
- **Schema Migration**: `migrateDocumentToCurrentVersion()` upgrades legacy `0.9.0` records to `1.0.0`.
- **Validation**: Enforces required fields, ISO-8601 dates/timestamps (`retrievedAt >= publishedAt`), semantic versions, checksum format (`sha256:` or `fnv1a64:`), official HTTPS domain allowlist (`.gov.in`, `.nic.in`), forbidden PHI/clinical/verdict keys, and out-of-scope claim detection.
- **Checksums**: `computeDocumentChecksum()` uses Web Crypto `SHA-256` when available with deterministic synchronous `fnv1a64:` fallback (`computeContentDigestSync()`).
- **Duplicate Detection & Updates**: `ingestSourceUpdate()` skips exact duplicates, rejects mutated payloads reusing an existing version string, enforces monotonic semver increments, and archives superseded snapshots inside `archivedHistory`.
- **Jurisdiction Matching**: `matchJurisdiction()` matches state, district, block, and programme type with explicit mismatch reasons.
- **Source-Health Priority**:
  1. `missing_provenance` — Missing official HTTPS URL or `lastVerifiedDate`.
  2. `conflicting` — Multiple active official records in the same logical series disagree without supersession.
  3. `unavailable` — Official URL unreachable (prior verified snapshot and timestamp remain visible).
  4. `stale` — More than 180 days since `lastVerifiedDate`.
  5. `review_due_soon` — 121–180 days since `lastVerifiedDate` (or future date sanity warning).
  6. `healthy` — Verified within 120 days with reachable HTTPS official source.

## Privacy, Security, Retention & Correction Workflow (`governance.js`)
### Privacy & Security Safeguards
- **Zero PHI by design**: Schema validators recursively reject keys such as `patientName`, `abhaId`, `mrn`, `opdNumber`, `aadhaar`, `pan`, `phone`, `symptoms`, `diagnosis`, `triageLevel`, `prescription`, `labResult`, `medicalRecord`, `otp`, and `accessToken`.
- **Auto-Redaction**: `redactHealthAndPiiText()` masks emails, Aadhaar-format 12-digit numbers, PANs, Indian phone numbers, ABHA/health IDs, MRN/OPD references, OTP/token patterns, honorific-prefixed names, clinical/symptom terms flagged for triage screening, and long numeric IDs.
- **Auto-Hold Sensitive Disclosures**: Community submissions containing redacted PHI/PII or clinical triage cues are automatically placed in `held_sensitive` and kept isolated from official directory records.
- **Export Safety**:
  - CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - JSON exports exclude unverified `community` submissions by default and recursively strip forbidden keys.
- **Least-Privilege Roles**: `public_viewer`, `contributor`, `reviewer`, `editor`, `maintainer` (unknown roles fail closed to `public_viewer`). The UI role selector is strictly a **client-side permission preview**; production deployments must enforce server-verified identity claims.

### Retention Policy
- **Published Official Documents & Version History**: Retained in `archivedHistory` for public auditability; never overwritten or silently deleted.
- **Browser Local Storage**: Stores non-PHI workflow preview state only (`civic_district_health_referral_v1_`), with automatic safe in-memory fallback when `localStorage` is unavailable.
- **Community Corrections Held as Sensitive (`held_sensitive`)**: Retained only in redacted form for editorial triage (target review SLA: 7 working days), then purged or resolved without publishing redacted content.
- **Audit Logs**: Append-only reviewer transition metadata referencing public record IDs only (no personal identities or patient records).

### Correction Workflow
1. Public user submits a correction referencing a target public record ID (optional official HTTPS `.gov.in`/`.nic.in` source URL).
2. Submission passes `sanitizeCorrectionSubmission()` for automatic PHI/PII/triage redaction. Flagged items are held as `held_sensitive`.
3. Reviewer transitions status (`under_review`, `needs_official_source`, `rejected`, or `verified_for_update`) with audit note.
4. Editor/Maintainer promotes verified updates into a new monotonic semantic version only when an official HTTPS document reference is supplied; prior versions remain in `archivedHistory`.

## Update Frequency & Source Limitations
- **Active Official Circulars & Schedules**: Quarterly verification cycle (warning at 121 days, stale after 180 days) + event-driven updates when state/district portals publish corrigenda or suspension notices.
- **Source Link Health**: Weekly HTTPS reachability and metadata check.
- **Limitations**: Seed records are illustrative examples demonstrating the normalized provenance model and edge cases. Always confirm live facility timings, referral slips, and helpline hours directly on the linked `.gov.in`/`.nic.in` portals or via state helpline `104`/`108`.

## Maintenance Ownership
- **Primary Maintainers**: Civic-Help-Setu Public Health Directory Provenance Working Group
- **Schema Owner**: Civic Data Schema Working Group (`v1.0.0`)
- **Editorial Review**: Designated District Health Directory Reviewer
- **Escalation Channel**: In-app Editorial Review & Corrections tab or repository issue tracker referencing public record IDs only (never submit PHI).

## Verification Commands
```bash
npx vitest run src/features/districtHealthReferralNetwork/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtHealthReferralNetwork/ src/learn/routes/district-health-referral-network.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtHealthReferralNetwork/ src/learn/routes/district-health-referral-network.js
npm run build
```
