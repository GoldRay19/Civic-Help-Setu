# Public Government Industrial Estate Common Utility Service and Maintenance Accountability Map (`#5632`)

## Overview
- **Issue**: `#5632` — `[NSOC26][level3][feature] Public Government Industrial Estate Common Utility Service and Maintenance Accountability Map`
- **Route**: `/learn/industrial-estate-utility-accountability-map` (auto-discovered via [`src/learn/routes/industrial-estate-utility-accountability-map.js`](../src/learn/routes/industrial-estate-utility-accountability-map.js); zero edits to shared files such as `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*.json`)
- **Feature Module**: [`src/features/industrialEstateUtilityMap/`](../src/features/industrialEstateUtilityMap/)
- **Schema Version**: `1.0.0` (with forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Issues **no** official certification.
- Makes **no** legal entitlement decision.
- Executes **no** automatic government transaction.
- Collects **zero** private business, tenant, plot-allottee, GSTIN, CIN, Udyam, turnover, lease, or personal contact data.

## Normalized Versioned Data Models (`schemas.js`, v1.0.0)
All five normalized entity types carry `schemaVersion`, `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `lastVerifiedAt`, `documentVersion`, `retrievalStatus`, `checksumSha256`, `supersededBy`):

| Entity | Purpose |
| --- | --- |
| `authority` | State industrial development corporation (MIDC, GIDC, SIPCOT, KIADB), urban local body (PCMC, BBMP), pollution control board (GPCB), or state power utility (TNPDCL/TANGEDCO) with HTTPS `.gov.in`/`.nic.in` portal, grievance, and RTI URLs |
| `asset` | Public shared common utility asset (`roads`, `drainage`, `lighting`, `water`, `common_facilities`, `power_distribution`, `waste_cetp`, `fire_safety`) linked to its managing authority, optional handoff authority, location, maintenance contract, timestamped `statusUpdatedAt`, outage notices, SLA target, and complaint route |
| `document` | Versioned `responsibility_order`, `maintenance_contract`, `outage_notice`, `complaint_charter`, `tariff_circular`, `corrigendum`, or `withdrawal_notice` with `logicalSeriesId` and `archivedHistory` |
| `location` | Public industrial estate boundary/zone metadata only (estate code, state, district, total hectares, common utility zones). Zero private plots or tenant directories |
| `reportingPeriod` | Financial year or quarterly maintenance review cycle with validated `startDate` and `endDate` |

### Version History & Migration
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records (flat provenance fields, legacy `layer`, aliased entity types, `serviceStatusUpdatedAt`) to `1.0.0` without mutating the input.
- `diffRecordVersions()` generates deterministic, sorted field-level diffs across nested provenance, contract, outage, and complaint-route fields.

## Data Layer Separation
1. **`[OFFICIAL]` (`official`)**: Government-issued orders, contracts, outage notices, and charters citing HTTPS `.gov.in`/`.nic.in` portals with publication date, retrieval timestamp, last-verified date, semantic version, and SHA-256 checksum.
2. **`[DERIVED]` (`derived`)**: System-computed timelines, comparison rows, SLA summaries, conflict groups, referential audits, and source-health states (`isOfficialFinding: false`).
3. **`[COMMUNITY]` (`community_submitted`)**: Sanitized correction, contradiction, outage-update, broken-link, or sensitive-disclosure reports queued for editorial review (`isOfficialFinding: false`, `verifiedFinding: false`); never mutates official records directly.

## Ingestion Validation, Duplicate Detection, Checksums & Source Health (`ingestion.js`)
- Pure-JS FIPS 180-4 SHA-256 (`sha256Hex`, `computeRecordChecksum`, `verifyDocumentChecksum`), verified bit-for-bit against Node's `crypto.createHash('sha256')`.
- Strict validation: required fields, valid ISO-8601 dates/timestamps, chronological ordering (`retrievedAt >= publishedAt`, `lastVerifiedAt >= publishedAt`, `endDate >= startDate`, `expectedRestorationAt >= reportedAt`), semver format, HTTPS `.gov.in`/`.nic.in` domain checks for official records, and mandatory `statusUpdatedAt` timestamps on assets.
- Rejects forbidden private-business keys (`gstin`, `cin`, `pan`, `udyamNumber`, `tenantName`, `ownerName`, `plotAllottee`, `privatePlotNo`, `factoryLicenseNo`, `turnoverInr`, `leaseAmountInr`, personal contact fields) and out-of-scope keys (`officialCertification`, `legalEntitlement`, `autoSubmit`, `complianceScore`).
- Duplicate detection via `computeRecordDedupeKey()` + SHA-256 digest: exact duplicates are skipped cleanly; mutated payloads reusing an existing version are rejected; newer semver records sharing a `logicalSeriesId` move prior versions into `archivedHistory` with `supersededBy`.
- `matchJurisdiction()` validates national (`IN`), state (`IN-MH`), district (`IN-MH-PNQ`), and estate (`IN-MH-PNQ-CHAKAN2`) authority coverage; `validateCrossEntityReferences()` audits all foreign keys and jurisdiction alignments.
- Priority-ordered source-health monitoring (`evaluateSourceHealth`):
  1. `missing_provenance`
  2. `checksum_mismatch`
  3. `conflicting` (disagreeing `managingAuthorityId`, `slaHours`, `contractEndDate`, or `expectedRestorationAt` across active official records)
  4. `unavailable` (`unavailable` or `withdrawn`)
  5. `stale` (last verified > 180 days ago)
  6. `review_due_soon` (last verified 121–180 days ago or future date anomaly)
  7. `healthy` (last verified within 120 days)
- `evaluateServiceInterruptionStatus()` flags missing status timestamps, active interruptions stale for > 7 days, and unknown/stale asset statuses.

## Privacy, Security & Retention (`privacy.js`)
- **Fail-closed RBAC preview**: Unknown/missing roles default to `public_viewer`. Roles: `public_viewer`, `contributor`, `reviewer`, `editor`, `maintainer`. *Production deployments must enforce permissions using server-verified identity claims.*
- **PII & private-business redaction**: `redactSensitiveText()` masks GSTIN, CIN, Udyam numbers, PAN, Aadhaar, IFSC, UPI IDs, Indian phone numbers, emails, bank accounts, API/bearer tokens, private plot/unit/shed numbers, labeled business/owner/tenant/rent/lease disclosures, honorific-prefixed names, and long numeric IDs. Flagged reports auto-route to `flagged_sensitive`.
- **Safe exports**: JSON exports recursively strip forbidden keys and exclude unverified community reports by default; CSV exports neutralize spreadsheet formula injection (CWE-1236) prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`); plain-text accessible report export requires no raw HTML.
- **Retention**:
  - Local browser sandbox uses `localStorage` with automatic in-memory fallback; nothing is uploaded remotely.
  - Superseded official document versions remain archived in `archivedHistory` with SHA-256 checksums for auditability.
  - Outage notices retained 24 months after restoration for disruption trend transparency.
  - Rejected or sensitive-flagged community drafts should be purged after 90 days in production.
  - Editorial and ingestion audit logs store only roles, record IDs, actions, timestamps, and redacted rationales (recommended production retention: 24 months).
  - Private business data: **0 days (never collected)**.

## Maintainer Correction Workflow
1. Contributor submits a sanitized report referencing a public estate, asset, or document ID and an optional HTTPS `.gov.in`/`.nic.in` source URL.
2. Automated screening redacts sensitive/private-business patterns and sets `status: 'flagged_sensitive'` if detected.
3. Editorial reviewer verifies the official circular, records a redacted rationale, and transitions the submission through allowed workflow states (`under_review` → `verified_for_draft` / `needs_evidence` / `rejected` / `redacted_and_closed`), appending an immutable audit entry.
4. Confirmed updates are ingested as a new semver version with retrieval timestamp and SHA-256 checksum while prior versions move to `archivedHistory`.

## Update Frequency & Source Limitations
- **Responsibility Orders & Handover Circulars**: Quarterly or upon state/ULB Gazette publication.
- **Maintenance Contracts**: At tender award, extension, or corrigendum release.
- **Outage Notices**: Event-driven; active interruptions should be refreshed at least every 7 days.
- **Complaint Routes & Helplines**: Monthly HTTPS link verification.
- **Illustrative data notice**: Seed entries reference real `.gov.in`/`.nic.in` portals to demonstrate the schema, conflict display, freshness states, and review workflow. Always verify live records directly on the linked official portal.

## Verification
```bash
npx vitest run src/features/industrialEstateUtilityMap/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/industrialEstateUtilityMap/ src/learn/routes/industrial-estate-utility-accountability-map.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/industrialEstateUtilityMap/ src/learn/routes/industrial-estate-utility-accountability-map.js
npm run build
```
