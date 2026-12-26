# Public Government Records Retention Schedule and Destruction Notice Transparency Explorer (`#5597`)

## Overview
- **Issue**: `#5597` — `[NSOC26][level3][feature] Public Government Records Retention Schedule and Destruction Notice Transparency Explorer`
- **Route**: `/learn/public-records-retention-destruction-explorer` (auto-discovered via [`src/learn/routes/public-records-retention-destruction-explorer.js`](../src/learn/routes/public-records-retention-destruction-explorer.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or locale files)
- **Feature Module**: [`src/features/publicRecordsRetentionExplorer/`](../src/features/publicRecordsRetentionExplorer/)
- **Schema Version**: `1.0.0` (with deterministic forward migration from `0.9.0`)

## Purpose & Out-of-Scope Boundaries

This cross-department explorer helps citizens, researchers, RTI applicants, and civic archivists
trace government record classes to their governing retention schedules, authority orders,
archival transfer rules, and published destruction notices — along with version history,
jurisdiction mapping, and source provenance (`sourceUrl` and `lastVerifiedDate`).

**Out of scope:**
- **No automatic government submissions** (no automated RTI, archival transfer, or notice objection filings).
- **No legal determinations** (does not certify whether any specific physical file is legally exempt from destruction or subject to litigation hold).
- **No claims of official endorsement** (portal links reference official `.gov.in` / `.nic.in` sources, while catalog entries are clearly labeled illustrative reference extracts for transparency & schema verification).
- **Missing schedules remain explicitly marked `unknown`** and are never guessed or inherited across unrelated state/municipal jurisdictions.
- **Proposed vs. completed disposal remain strictly distinct** (`proposed` notices indicate pending weeding/appraisal; `completed` notices require an executed date, authorizing order, and disposal method).

## Architecture & Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-records-retention-destruction-explorer.js` | Zero-conflict auto-discovered Learn route entry |
| `src/features/publicRecordsRetentionExplorer/schemas.js` | Normalized entities (`v1.0.0`), `0.9.0 -> 1.0.0` migration, jurisdiction boundary enforcement, provenance helper, field diffing, PII & out-of-scope guards |
| `src/features/publicRecordsRetentionExplorer/dataset.js` | Cross-department illustrative dataset across Central (DARPG/NAI), MH (Pune PMC), KA (Bengaluru BBMP), TN (Chennai Public Health), UP (Lucknow Treasury), and RJ (Jaipur Secondary Education) with FIPS 180-4 SHA-256 checksums |
| `src/features/publicRecordsRetentionExplorer/ingestion.js` | Pure-JS SHA-256, 3 external ingestion adapters (`adaptCentralArchivesFeed`, `adaptStateGazetteNoticeFeed`, `adaptDepartmentalScheduleRow`), validation, deduplication, immutable version updates, and source-health monitoring |
| `src/features/publicRecordsRetentionExplorer/governance.js` | PII redaction by default, strict `official` / `derived` / `community` isolation, editorial review queue state machine with audit trail, and formula-safe CSV/JSON/text exports |
| `src/features/publicRecordsRetentionExplorer/explorerEngine.js` | Cross-department traceability graph, material-claim provenance extraction, jurisdiction boundary resolver, multi-facet filtering, version diffs, and disposal timelines |
| `src/features/publicRecordsRetentionExplorer/storage.js` | SSR-safe `localStorage` state (`civicbridge_records_retention_explorer_v1`) with in-memory fallback |
| `src/features/publicRecordsRetentionExplorer/PublicRecordsRetentionExplorer.jsx` | Accessible mobile-first UI with dedicated **Low-Bandwidth View** toggle, explicit conflict/stale/unavailable/unknown banners, and provenance inspectors |
| `src/features/publicRecordsRetentionExplorer/explorer.css` | Theme-aware accessible CSS (dark/light variables, `>=44px` touch targets, `.prre-low-bandwidth` compact layout) |

## Normalized Data Schemas (`schemas.js`, v1.0.0)

Every entity carries `schemaVersion`, `logicalSeriesId`, explicit `dataLayer` (`official`, `derived`, or `community`), and structured `provenance`:
- `provenance`: `{ sourceName, sourceUrl, publishedAt, retrievedAt, lastVerifiedDate, documentVersion, checksum, checksumUnavailableReason, retrievalStatus, unavailableReason, supersededBy }`

| Entity Type | Key Fields & Relationships |
| --- | --- |
| `jurisdiction` | `level` (`central` \| `state` \| `district` \| `municipal` \| `department_unit`), `stateCode`, `state`, `district`, `jurisdictionKey`, `governingAct`, `parentJurisdictionId`, `adoptedScheduleIds[]` |
| `authority` | `name`, `department`, `jurisdictionId`, `authorityType`, HTTPS `portalUrl`, `recordsOfficerChannelUrl` |
| `record_class` | `title`, `department`, `recordCategory`, `jurisdictionId`, `authorityId`, `scheduleStatus` (`known` \| `unknown`), `retentionScheduleId` (`null` when unknown), `archivalTransferRuleId`, `containsPersonalData`, `sensitivityTier` |
| `retention_schedule` | `title`, `jurisdictionId`, `authorityId`, `authorityOrderIds[]`, `recordClassIds[]`, `scheduleStatus`, `retentionYears` (positive integer \| `'permanent'` \| `null`), `retentionTrigger`, `disposalAction`, `effectiveFrom`, `effectiveTo`, `versionHistory[]` |
| `authority_order` | `orderNumber`, `title`, `issuingAuthorityId`, `jurisdictionId`, `documentId`, `effectiveFrom`, `supersedesOrderId`, `status` |
| `archival_transfer_rule` | `title`, `archivesAuthorityId`, `jurisdictionId`, `documentId`, `transferTriggerYears`, `requiresArchivalSignOff`, `publicAccessAfterYears`, `appraisalChecklistRef` |
| `destruction_notice` | `noticeNumber`, `jurisdictionId`, `authorityId`, `authorityOrderId`, `retentionScheduleId`, `recordClassIds[]`, `disposalStage` (`proposed` \| `stayed` \| `completed` \| `transferred_to_archives` \| `unknown` \| `none`), `proposedDisposalWindow`, `objectionDeadline`, `completedDate`, `disposalCertificateRef`, `disposalMethod` |
| `document` | `documentType`, `title`, `provenance.checksum` (64-char SHA-256 hex) or `checksumUnavailableReason`, `versionHistory[]` |

### Jurisdiction Boundary Enforcement
`isScheduleApplicableToJurisdiction(schedule, targetJurisdiction)` permits applicability **only** when:
1. `schedule.jurisdictionId === targetJurisdiction.id`, or
2. `targetJurisdiction.id` is explicitly listed in `schedule.applicableJurisdictionIds`, or
3. `schedule.id` is explicitly listed in `targetJurisdiction.adoptedScheduleIds`, or
4. `schedule.jurisdictionId === targetJurisdiction.parentJurisdictionId` AND `schedule.inheritsToChildUnits === true`.

Cross-state or central-to-municipal leakage is blocked by default (`jurisdiction_boundary_mismatch`).

### Version Immutability & Effective Dates
`applyVersionedRecordUpdate(existingRecord, incomingRecord)` enforces:
- Identical `documentVersion` + identical `computeContentFingerprint()` → `deduplicated_unchanged`.
- Identical `documentVersion` + modified payload → rejected (`immutable_version_conflict`).
- Lower `documentVersion` → rejected (`version_regression`).
- Earlier `effectiveFrom` on a newer version → rejected (`effective_date_regression`).
- Valid upgrade → archives the prior snapshot into `versionHistory[]` with `superseded: true`, `supersededAt`, `supersededBy`, and `previousChecksum`.

## Data Layer Isolation, PII Protection & Editorial Review

1. **Layer Separation**:
   - `official`: Validated records citing HTTPS government portals (`.gov.in`, `.nic.in`, `.gov`, `.nic`).
   - `derived`: Conflict detections, source-health classifications, timelines, and diffs (`isOfficialSource: false`).
   - `community`: User observations (`verifiedOfficial: false`), stored separately and excluded from JSON exports by default.
2. **PII Protection by Default**:
   - `FORBIDDEN_PII_KEYS` rejects Aadhaar, PAN, passport, voter ID, citizen/patient/student/taxpayer names, email, phone, address, bank account, IFSC, UPI, and medical diagnosis keys during ingestion and strips them recursively from exports.
   - `redactSensitiveText()` masks inline personal identifiers on community submission and editorial review intake.
   - Record classes containing personal files (`restricted_personal` / `redacted_metadata_only`) expose retention rules without individual case records.
3. **Editorial Review Queue**:
   - Tracks `schedule_conflict`, `stale_verification` (>180 days since `lastVerifiedDate`), `missing_schedule`, `unavailable_source`, and `sensitive_data_hold` items via `ALLOWED_REVIEW_TRANSITIONS` with append-only `auditTrail`.

## Maintenance & Verification Procedures

### Adding or Updating an Official Schedule / Notice
1. Check the primary government portal (`.gov.in` / `.nic.in`) for the updated order, schedule, or destruction notice.
2. Never overwrite an existing `documentVersion` or `checksum` in `dataset.js`; increment `documentVersion` and preserve the superseded snapshot in `versionHistory[]`, or route incoming feeds through `adaptCentralArchivesFeed`, `adaptStateGazetteNoticeFeed`, or `adaptDepartmentalScheduleRow` + `ingestRecordsBatch`.
3. Keep `proposed` destruction notices strictly separate from `completed` disposal certificates; leave unscheduled record classes explicitly as `scheduleStatus: 'unknown'` and `retentionYears: null`.
4. Confirm `lastVerifiedDate` and `provenance.sourceUrl` are populated for every material claim.

### Periodic Source-Health & Security Checks
Run weekly / prior to every PR:
```bash
npx vitest run src/features/publicRecordsRetentionExplorer/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicRecordsRetentionExplorer/ src/learn/routes/public-records-retention-destruction-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicRecordsRetentionExplorer/ src/learn/routes/public-records-retention-destruction-explorer.js
npm run contracts:check
npm run build
```
