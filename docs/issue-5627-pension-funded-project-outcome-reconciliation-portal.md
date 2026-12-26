# Public Government Pension Funded Project Disclosure and Outcome Reconciliation Portal (`#5627`)

## Overview
- **Issue**: `#5627` — `[NSOC26][level3][feature] Public Government Pension Funded Project Disclosure and Outcome Reconciliation Portal`
- **Route**: `/learn/pension-funded-project-outcome-reconciliation-portal` (auto-discovered via [`src/learn/routes/pension-funded-project-outcome-reconciliation-portal.js`](../src/learn/routes/pension-funded-project-outcome-reconciliation-portal.js); zero edits to `App.jsx`, `Navbar.jsx`, `Services.jsx`, or other shared files)
- **Feature Module**: [`src/features/pensionFundedProjectPortal/`](../src/features/pensionFundedProjectPortal/)
- **Schema Version**: `1.0.0` (supports forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Provides **no** official certification, **no** legal entitlement decision, and **no** automatic government transaction.
- **Allocated**, **released**, and **utilized** funds remain strictly distinct; missing values remain `null` (`"Not reported"`).
- **Non-misuse policy**: Differences or gaps between allocated, released, and utilized amounts reflect timing lags, pending utilization certificates, or incomplete disclosure—**never** proof of misuse or fraud.
- Excludes **all** personal pensioner/beneficiary data (names, PPO numbers, Aadhaar, PAN, bank accounts, IFSC, phone numbers, emails). Outcome records store **aggregate counts only**.

## Normalized Data Models (`schemas.js`, v1.0.0)
Every entity stores `schemaVersion`, distinct `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `reviewedAt`, `documentVersion`, `retrievalStatus`, `supersededBy`, `checksumSha256`, `checksumStatus`, `referenceNumber`):

| Entity | Purpose |
| --- | --- |
| `authority` | Sanctioning authorities, pension fund boards, treasuries, implementing agencies, and audit bodies with `jurisdictionScope` (`national`, `state`, `district`, `municipal`), `districtsCovered`, and official HTTPS portal URLs |
| `programme` | Pension-funded public projects/assets with distinct `allocatedAmountLakhs`, `releasedAmountLakhs`, `utilizedAmountLakhs`, `outcomeClaim`, `logicalSeriesId`, and immutable `archivedHistory` |
| `document` | Linked records across the full funding-to-outcome chain: `sanction_order`, `fund_release`, `milestone_report`, `utilization_certificate`, `completion_report`, `outcome_claim`, `audit_observation`, `corrigendum` |
| `location` | Public asset location metadata (`state`, `district`, `blockOrWard`, `siteName`, `assetCode`, `jurisdictionCode`, `publicAddress`) |
| `reporting_period` | Fiscal year and reconciliation window (`startDate`, `endDate`, `expectedReportingDueDate`, `periodStatus`) |

### Version History & Migration
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` flat records to normalized `1.0.0` records while recording `migratedFromVersion`.
- `diffRecordVersions()` computes deterministic field-level diffs across archived and active versions (ignoring `archivedHistory`).

## Data Layer Separation
1. **`official`**: Sourced from approved HTTPS government domains (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`, `cag.gov.in`, `pfrda.org.in`, `epfindia.gov.in`, `pensionersportal.gov.in`).
2. **`derived`**: Locally computed KPI rollups, funding-stage gaps, timelines, comparison tables, source-health checks, and side-by-side contradiction alerts (`isProofOfMisuse: false`).
3. **`community_submitted`**: Sanitized public correction tips and sensitive-disclosure flags (`isOfficialFinding: false`, `verifiedFinding: false`). Never overwrites official records automatically.

## Ingestion Validation, Duplicate Detection & Source Health (`ingestion.js`)
- Validates required fields for all 5 entities, ISO-8601 calendar dates/timestamps, ordering (`retrievedAt >= publishedAt`, `endDate >= startDate`), non-negative funding figures, semver versions, approved HTTPS URLs, and 64-char hex SHA-256 checksums.
- Recursively blocks forbidden PII keys and out-of-scope certification keys, plus scans free text for embedded personal identifiers.
- Verifies authority-to-location jurisdiction alignment (`verifyAuthorityJurisdiction()`).
- Detects exact duplicates via `computeRecordDedupeKey()` and deterministic FNV-1a `computeContentFingerprint()`.
- Rejects mutated payloads reusing an existing semver version; archives prior snapshots into `archivedHistory` with `supersededBy` when a higher semver revision is ingested.
- Evaluates source health in strict priority order:
  1. `missing_provenance`
  2. `conflicting` (side-by-side without auto-resolution)
  3. `unavailable` (HTTP unavailable or checksum mismatch)
  4. `stale` (last verified > 120 days ago OR reporting due date passed with missing outcome evidence)
  5. `review_due_soon` (last verified 91–120 days ago, future review timestamp anomaly, or unavailable checksum)
  6. `healthy`

## Privacy, Security & Retention Policy (`privacy.js`)
- **Role-based editorial boundary preview** (unknown roles fail closed to `public_viewer`):
  - `public_viewer`: Read explorer, timelines, comparison table; export official/derived records; submit sanitized corrections.
  - `contributor`: Above + view editorial queue.
  - `reviewer`: Above + triage editorial items & sensitive disclosures, view non-PII audit log.
  - `editor`: Above + apply ingestion batches, supersede versions, opt-in export of unverified community tips.
  - `maintainer`: Full preview permissions including record archival.
  - *Production requirement*: Enforce authorization server-side using verified identity claims.
- **Automatic redaction**: Masks emails, Aadhaar, PAN, IFSC, PPO numbers, Indian phone numbers, bank account numbers, bearer/JWT tokens, and labeled beneficiary/pensioner names on intake and in reviewer notes.
- **Export safety**: JSON exports recursively strip forbidden keys and exclude unverified community tips by default; CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Retention**:
  - **Official archived orders & snapshots**: Permanent (immutable history + SHA-256 checksums).
  - **Derived reconciliation & health snapshots**: Rolling 18 months.
  - **Community correction & sensitive-disclosure tips**: 180 days if unverified; redacted immediately on intake.
  - **Editorial review audit logs**: 3 years (record IDs and role actions only; zero personal data).
  - **Personal beneficiary / pensioner PII**: Zero retention (rejected at ingestion, redacted in free text, stripped before export).

## Correction Workflow & Editorial Review
1. Public user or contributor submits a factual correction or sensitive-disclosure flag citing the affected project and optional official HTTPS URL.
2. Intake automatically redacts sensitive patterns and tags the entry `community_submitted` / `pending_review`.
3. Reviewer triages through guarded transitions (`pending_review` -> `under_review` -> `needs_official_source` / `verified_for_draft` / `redacted_and_archived` / `rejected` / `resolved_by_corrigendum`).
4. Editor ingests the verified official corrigendum/update with a bumped semver version; prior snapshot is archived automatically with a recorded non-PII audit entry.

## Maintainer Operations & Update Cadence
- **Active FY reporting periods**: Monthly portal check and SHA-256 verification.
- **Closed FY reconciliations & audit observations**: Event-driven within 5 working days of official publication.
- **Source-health audit**: Weekly triage of `missing_provenance`, `conflicting`, `unavailable`, and `stale` flags.
- **Privacy & schema audit**: Quarterly verification of PII blocking, redaction rules, and retention purge execution.
- **Escalation**: Open a repository issue referencing public `programmeId` or `documentId` only — never include personal pensioner or beneficiary identifiers.

## Verification
```bash
npx vitest run src/features/pensionFundedProjectPortal/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/pensionFundedProjectPortal/ src/learn/routes/pension-funded-project-outcome-reconciliation-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/pensionFundedProjectPortal/ src/learn/routes/pension-funded-project-outcome-reconciliation-portal.js
npm run build
```
