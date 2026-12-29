# District Public Health Facility Equipment Availability & Maintenance Disclosure Portal (`#5609`)

- **Issue:** `#5609` — `[NSOC26][level3][feature] District Public Health Facility Equipment Availability and Maintenance Disclosure Portal`
- **Route:** `/learn/district-health-equipment-portal` (auto-discovered via [`src/learn/routes/district-health-equipment-portal.js`](../src/learn/routes/district-health-equipment-portal.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/districtHealthEquipmentPortal/`](../src/features/districtHealthEquipmentPortal/)
- **Schema Version:** `1.0.0` (with forward migration from `0.9.0`)

## Purpose & Out-of-Scope Boundaries

Published public health facility directories rarely distinguish whether essential diagnostic, oxygen, dialysis, imaging, or cold-chain equipment is physically installed, actively operational, temporarily under maintenance, or reported unavailable. This portal provides a district equipment inventory view grounded in official facility disclosures, maintenance notices, procurement records, and immutable update history.

**Out of scope:**
- **No automatic approvals** — all moderation and update transitions require explicit human review under RBAC permissions.
- **No facility or equipment certification** — displayed statuses reflect linked official disclosures rather than quality or accreditation certification by Civic Help Setu.
- **No payment processing** — procurement records appear strictly as public transparency references.
- **No legal determinations** — conflicting or stale notices are presented neutrally without fault or liability rulings.
- **Zero patient data** — no patient identities, clinical notes, UHID/MRN/ABHA identifiers, or personal contacts are collected or exposed.

## Normalized Data Models (`v1.0.0`)

| Entity Type | Key Fields |
| --- | --- |
| `authority` | `id`, `name`, `authorityKind`, `stateCode`, `district`, `coveredDistricts[]`, `jurisdictionScope`, `officialPortalUrl`, `provenance` |
| `location` | `id`, `facilityCode`, `facilityName`, `facilityType`, `stateCode`, `district`, `blockOrWard`, `jurisdictionKey`, `authorityId`, `provenance` |
| `equipment` | `id`, `logicalSeriesId`, `locationId`, `authorityId`, `equipmentCode`, `equipmentName`, `equipmentCategory`, `departmentUnit`, `quantitySanctioned`, `effectivePeriodId`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `documentType` (`facility_disclosure`, `maintenance_notice`, `procurement_record`, `installation_report`, `update_notice`, `corrigendum`), `title`, `referenceNumber`, `authorityId`, `locationId`, `equipmentId`, `effectivePeriodId`, `archivedHistory[]`, `provenance` |
| `status` | `id`, `logicalSeriesId`, `equipmentId`, `locationId`, `authorityId`, `effectivePeriodId`, `operationalState` (`installed`, `operational`, `under_maintenance`, `unverified`), `stateSummary`, `maintenanceReason`, `expectedResumeDate`, `supportingDocumentIds[]`, `verifiedOfficial`, `archivedHistory[]`, `provenance` |
| `effective_period` | `id`, `label`, `periodKind`, `effectiveFrom`, `effectiveTo`, `provenance` |

Every official entity carries `provenance`: `sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `checksum` (`sha256:...`), `contentHash`, `previousContentHash`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Distinct Equipment States & Layer Separation

1. **Four Distinct States**:
   - `installed`: Delivered and physically installed on site; awaiting commissioning/QA clearance (never conflated with operational).
   - `operational`: Verified active in routine service within its current effective period.
   - `under_maintenance`: Temporarily offline under an AMC, calibration, or repair notice.
   - `unverified`: Reported unavailable, missing recent verification, source unavailable, or subject to conflicting official notices.
2. **Three Separate Data Layers**:
   - `official`: Facility disclosures, maintenance notices, and procurement orders linked to HTTPS `.gov.in` / `.nic.in` portals.
   - `derived` (`isOfficialFact: false`): Computed freshness age, linkage completeness, and planning advisories — withheld whenever active conflicts, missing provenance, or unavailable sources exist.
   - `public_submission` (`verifiedOfficial: false`): Citizen/observer reports isolated in browser overlay storage (`civicbridge_district_health_equipment_portal_v1`) and auto-redacted before queuing.

## Ingestion Validation, Deduplication & Source-Health Rules

- **Linkage & Date Validation (`schemas.js`, `ingestion.js`)**: Validates calendar dates (`YYYY-MM-DD`), timestamp ordering (`retrievedAt >= publishedAt`, `lastVerifiedDate >= publishedAt`, `effectiveTo >= effectiveFrom`), foreign-key existence (`location -> authority`, `equipment -> location/authority`, `status -> equipment/location/authority/effectivePeriod/supportingDocumentIds`), and state/district jurisdiction boundaries.
- **Deduplication & Immutable Archival**:
  - Identical semver + identical SHA-256 `contentHash` -> skipped (`duplicate_identical_hash`).
  - Identical semver + altered payload -> rejected (`immutable_version_collision`).
  - Lower semver -> rejected (`version_regression`).
  - Higher semver -> snapshots active record into `archivedHistory[]` (`retrievalStatus: 'archived'`, closed `effectiveTo`, `supersededBy`) and records `previousContentHash`.
- **Source-Health Classification**:
  1. `missing_provenance`: Missing valid official URL, `lastVerifiedDate`, semver, or broken linkage.
  2. `conflicting`: Multiple active official statuses for the same equipment disagree (displayed side-by-side without guessing a winner).
  3. `unavailable`: Source endpoint returned unavailable/withdrawn.
  4. `stale`: `lastVerifiedDate` > `90` days before reference date.
  5. `review_due_soon`: `61–90` days old or future verification date clock skew.
  6. `healthy`: Verified within 60 days.

## Retention, Correction & Update Workflows

1. **Retention Policy**:
   - Official records, effective periods, SHA-256 checksums, and archived snapshots are retained permanently for public auditability.
   - Derived indicators are ephemeral read-time views (`isOfficialFact: false`).
   - Public submissions are de-identified on intake, excluded from default CSV/JSON exports, and retained up to 180 days pending corroboration.
   - Patient identifiers, clinical diagnoses, and personal contacts have **zero retention** (rejected at ingestion, redacted on intake, stripped at export).
2. **Correction Workflow**:
   - Public users or facility observers submit corrections via the Moderation tab; inputs containing patient or staff PII trigger automatic redaction and `held_sensitive` status.
   - `Editorial Moderator / Reviewer` triages and verifies items against an official HTTPS `.gov.in` / `.nic.in` notice (`under_review` -> `verified_for_update`), and `Data Registry Editor` applies a new semver snapshot (`resolved_applied`), preserving the prior version in `archivedHistory[]`.
   - Every moderation transition writes an immutable entry to `auditTrail[]`.
3. **Update Workflow**:
   - Scheduled source-health checks surface records older than 60 days (`review_due_soon`) and flag >90-day records (`stale`) in the moderation queue.
   - Contradictory disclosures stay side-by-side under `conflict_unresolved` until an official corrigendum or updated biomedical notice supersedes them.
4. **Public Exports**:
   - Both CSV and JSON exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) and preserve `sourceName`, `sourceUrl`, `referenceNumber`, `documentVersion`, `checksum`, `retrievedAt`, `lastVerifiedDate`, and the out-of-scope `disclaimer`.

## Verification Commands

```bash
npx vitest run src/features/districtHealthEquipmentPortal/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtHealthEquipmentPortal/ src/learn/routes/district-health-equipment-portal.js
npm run lint:security
npm run contracts:check
npm run build
```
