# Public Municipal Drainage Project Outfall and Maintenance Responsibility Directory (`#5629`)

## Overview
- **Issue**: `#5629` — `[NSOC26][level3][feature] Public Municipal Drainage Project Outfall and Maintenance Responsibility Directory`
- **Route**: `/learn/municipal-drainage-outfall-directory` (auto-discovered via [`src/learn/routes/municipal-drainage-outfall-directory.js`](../src/learn/routes/municipal-drainage-outfall-directory.js); zero edits to shared files such as `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*.json`)
- **Feature Module**: [`src/features/municipalDrainageOutfallDirectory/`](../src/features/municipalDrainageOutfallDirectory/)
- **Schema Version**: `1.0.0` (with forward migration from `0.9.0`)

## Out-of-Scope Guarantees
- Issues **no** official certification.
- Makes **no** legal entitlement decision.
- Executes **no** automatic government transaction.
- Excludes **sensitive critical-infrastructure data** (SCADA/telemetry endpoints, PLC/RTU details, gate/valve override codes, restricted schematics/subsurface blueprints, CCTV feeds, security vulnerabilities, exact access pins/coordinates) and personal contact records.

## Normalized Versioned Data Models (`schemas.js`, v1.0.0)
All five normalized entity types carry `schemaVersion`, `dataLayer` (`official`, `derived`, or `community_submitted`), and structured `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `lastVerifiedAt`, `documentVersion`, `retrievalStatus`, `checksumSha256`, `supersededBy`):

| Entity | Purpose |
| --- | --- |
| `authority` | Municipal stormwater drains department, state water resources/irrigation dept, highway drainage cell, railway culvert maintenance zone, pollution control board (monitoring), or peri-urban development authority with HTTPS `.gov.in`/`.nic.in` portal, grievance, and RTI URLs |
| `asset` | Public drainage project, outfall, trunk drain, secondary drain, box culvert, interceptor segment, retention basin outlet, or sluice-gate maintenance segment (public summary only) linked to location, reporting period, managing/handoff/candidate authorities, jurisdiction basis, maintenance plan, status timestamp, and complaint channel |
| `document` | Versioned `jurisdiction_order`, `maintenance_plan`, `desilting_schedule`, `handover_notice`, `boundary_notification`, `complaint_charter`, `tender_summary`, `corrigendum`, or `withdrawal_notice` with `logicalSeriesId` and `archivedHistory` |
| `location` | Area-level public catchment/zone/ward boundary metadata (`wardsCovered`, `crossesWardBoundary`, `crossesAgencyBoundary`, `adjacentJurisdictions`) — no exact coordinates or restricted blueprints |
| `reportingPeriod` | Pre-monsoon, monsoon, and financial-year maintenance windows with validated `startDate` and `endDate` |

### Responsibility Basis & Inferred Boundary Labelling
- `hasOfficialResponsibilityBasis(asset)` returns `true` **only** when `dataLayer === 'official'`, `jurisdictionBasis` is `official_order` or `official_handover_notice`, `managingAuthorityId` is populated, and provenance includes both `sourceUrl` and `lastVerifiedAt`.
- Assets with `inferred_boundary` are forced to `dataLayer: 'derived'`, keep `managingAuthorityId: null` (using `candidateAuthorityIds` instead), and are explicitly labelled **"Inferred Boundary (Not Officially Confirmed)"**.
- Conflicting orders (`disputed_overlap`) and missing records (`unassigned_missing`) are explicitly labelled and filterable.

### Version History & Migration
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records (flat provenance fields, aliased entity types/layers, legacy `isInferred`/`wards` fields) to `1.0.0` immutably.
- `diffRecordVersions()` emits deterministic, sorted field-level diffs across nested objects.

## Data Layer Separation
1. **`[OFFICIAL]` (`official`)**: Published government orders, handover notices, maintenance plans, and charters referencing HTTPS `.gov.in`/`.nic.in` URLs with retrieval timestamps, last-verified dates, semantic versions, and SHA-256 checksums.
2. **`[DERIVED]` (`derived`)**: System-computed KPIs, jurisdiction matcher results, inferred boundary mappings, comparison matrices, timelines, corridor groupings, referential audits, and source-health states (`isOfficialFinding: false`).
3. **`[COMMUNITY]` (`community_submitted`)**: Sanitized correction, contradiction, maintenance-plan update, broken-link, or sensitive-disclosure reports queued for editorial review (`isOfficialFinding: false`, `verifiedFinding: false`); never mutates official records directly.

## Ingestion Validation, Duplicate Detection, Checksums & Source Health (`ingestion.js`)
- Pure-JS FIPS 180-4 SHA-256 (`sha256Hex`, `computeRecordChecksum`, `verifyDocumentChecksum`), verified bit-for-bit against Node's `crypto.createHash('sha256')`.
- Validation checks: required fields, ISO-8601 date validity & chronological ordering (`retrievedAt >= publishedAt`, `lastVerifiedAt >= publishedAt`, `effectiveTo >= effectiveFrom`, `endDate >= startDate`), semver format, HTTPS `.gov.in`/`.nic.in` domain checks for official sources/portals, and strict prohibition of sensitive infrastructure/PII/out-of-scope keys.
- Duplicate detection via `computeRecordDedupeKey()` + SHA-256 digest: identical records are skipped cleanly; mutated payloads reusing the same or older semver version are rejected; newer semver records in the same logical series supersede the previous record while preserving its snapshot in `archivedHistory` with `supersededBy`.
- Source-health monitoring classifies every record as `healthy` (verified <=45 days), `aging` (46–90 days), `stale` (>90 days or flagged stale), `broken` (source check failed), `missing` (missing URL or verification date), or `conflicting` (open contradiction record).
- `runReferentialAudit()` verifies foreign-key integrity across authorities, assets, documents, locations, and reporting periods.

## Privacy, Security & Retention (`privacy.js`)
- **Zero sensitive infrastructure / PII storage**: `FORBIDDEN_SENSITIVE_KEYS` rejects SCADA/telemetry/PLC/override codes, restricted blueprints, vulnerabilities, exact coordinates, phones, emails, Aadhaar, PAN, and personal names during ingestion and strips them recursively during export.
- **Automated screening & redaction**: `screenAndRedactText()` redacts sensitive patterns in community submissions and review rationales; flagged submissions automatically enter `flagged_sensitive`.
- **Safe accessible exports**:
  - JSON export recursively strips forbidden keys and excludes unverified `[COMMUNITY]` drafts by default (and always excludes `flagged_sensitive` drafts).
  - CSV export neutralizes spreadsheet formula injection (CWE-1236) prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - Plain-text accessible report renders linear, screen-reader-friendly entries with provenance, last-verified dates, conflicts, and complaint channels.
- **Data retention policy**:
  - Browser sandbox uses `localStorage` with automatic in-memory fallback (`storage.js`); nothing is uploaded remotely.
  - Superseded official document snapshots remain in `archivedHistory` with SHA-256 digests for provenance auditability.
  - Rejected or `flagged_sensitive` community drafts should be purged after **90 days** in production deployments.
  - Editorial and ingestion audit entries store only roles, actions, timestamps, and redacted rationales (recommended production retention: **24 months**).
  - Sensitive critical-infrastructure details & personal contact data: **0 days (never stored)**.

## Maintainer Correction Workflow
1. Contributor submits a sanitized `[COMMUNITY]` report targeting a public asset or document ID with an optional HTTPS `.gov.in`/`.nic.in` source URL.
2. Automated screening redacts sensitive/PII patterns and routes flagged submissions to `flagged_sensitive`.
3. Editorial reviewer verifies the claim against official government records, enters a mandatory rationale (also screened/redacted), and transitions status via validated transitions (`pending_review` → `under_review` → `verified_for_draft` / `needs_evidence` / `rejected` / `redacted_and_closed`), appending an immutable audit entry.
4. Verified updates are published by ingesting a new semver official record with updated retrieval timestamp, `lastVerifiedAt`, and SHA-256 checksum while preserving the superseded snapshot in `archivedHistory`.

## Update Frequency & Limitations
- **Jurisdiction / Handover Orders**: Quarterly or upon municipal/state Gazette publication.
- **Maintenance & Desilting Plans**: Pre-monsoon (March–May), monsoon (June–September), and on corrigendum release.
- **Source Health & Complaint Links**: Monthly availability check (45-day aging / 90-day stale threshold).
- **Illustrative data notice**: Seed records reference real `.gov.in`/`.nic.in` portals to demonstrate schema integrity, inferred-boundary labelling, conflict display, freshness tracking, and editorial review. Always verify live jurisdiction directly on the linked official portal.

## Verification
```bash
npx vitest run src/features/municipalDrainageOutfallDirectory/
npx vitest run src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalDrainageOutfallDirectory/ src/learn/routes/municipal-drainage-outfall-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalDrainageOutfallDirectory/ src/learn/routes/municipal-drainage-outfall-directory.js
npm run build
```
