# Public Water Irrigation Project Command Area & Beneficiary Notice Reconciliation Explorer (`#5610`)

- **Issue:** `#5610` — `[NSOC26][level3][feature] Public Water Irrigation Project Command Area and Beneficiary Notice Reconciliation Explorer`
- **Route:** `/learn/irrigation-command-area-beneficiary-notice-explorer` (auto-discovered via [`src/learn/routes/irrigation-command-area-beneficiary-notice-explorer.js`](../src/learn/routes/irrigation-command-area-beneficiary-notice-explorer.js); zero changes to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or locale files)
- **Feature Module:** [`src/features/irrigationCommandAreaExplorer/`](../src/features/irrigationCommandAreaExplorer/)
- **Schema Version:** `1.0.0` (with deterministic migration from `0.9.0`)

## Purpose & Out-of-Scope Boundaries

Irrigation project boundary orders, command-area maps, rotational distribution schedules (warabandi / turn rosters), beneficiary notices, and grievance escalation channels are frequently scattered across state water resources portals, Command Area Development Authorities (CADA), district NIC notices, and local Water Users Association (WUA) boards. This explorer reconciles those records in one jurisdiction-aware view while preserving source provenance, retrieval timestamps, document versions, SHA-256 checksums, and last-verified dates.

**Out of scope:**
- **No automatic approval, certification, payment processing, or legal determination by Civic Help Setu** — guarded both in UI disclosures and schema/export assertions (`assertNoForbiddenOutOfScopeClaims`).
- **Uncertain parcel-level applicability is referred to the authority** — map layers explicitly expose `source` and `scale` (e.g., `1:25,000`, `1:50,000`) and direct survey/gat/khasra parcel inclusion questions to the jurisdictional Irrigation / CADA / Revenue authority.
- **Zero farmer/beneficiary PII** — personal names, phone numbers, Aadhaar, PAN, IFSC, bank accounts, and plot-owner identifiers are blocked by schema guards and redacted on public submission intake.

## Normalized Data Models (`schemas.js`, v1.0.0)

| Entity Type | Key Fields & Purpose |
| --- | --- |
| `authority` | `id`, `name`, `authorityKind`, `stateCode`, `district`, `jurisdictionScope`, `coveredDistricts[]`, `officialPortalUrl`, `grievanceChannel` |
| `location` | `id`, `projectId`, `stateCode`, `district`, `blockOrTaluka`, `jurisdictionKey`, `notifiedVillagesCount`, `notifiedCcaHectares`, `mapLayer` (`layerTitle`, `sourceName`, `sourceUrl`, `referenceNumber`, `scale`, `lastVerifiedDate`, `parcelApplicability`, `referralAuthorityId`, `coverageZones[]`) |
| `document` | `id`, `logicalSeriesId`, `projectId`, `authorityId`, `locationId`, `effectivePeriodId`, `documentCategory`, `notifiedCcaHectares`, `notifiedVillagesCount`, `rotationIntervalDays`, `effectiveFrom`, `effectiveTo`, `season`, `grievanceChannelRef`, `provenance`, `archivedHistory[]` |
| `effective_period` | `id`, `projectId`, `authorityId`, `periodType`, `season`, `irrigationYear`, `effectiveFrom`, `effectiveTo`, `timezone` (`Asia/Kolkata`), `provenance` |
| `status` | `id`, `projectId`, `authorityId`, `locationId`, `effectivePeriodId`, `reconciliationState`, `parcelApplicability`, `linkedDocumentIds[]`, `statusSummary`, `provenance` |
| `project` | Links `authorityId`, `locationId`, `statusId`, `effectivePeriodIds[]`, and `documentIds[]` under `provenance` |

Every official entity carries `provenance`: `sourceName`, `sourceUrl` (HTTPS `.gov.in`/`.nic.in`), `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion` (semver), `checksum` (deterministic SHA-256 hex, or `null` when unavailable), `previousChecksum`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Data Layer Separation

1. **`official`**: Government disclosures anchored to HTTPS `.gov.in` / `.nic.in` portals.
2. **`derived` (`isOfficialFact: false`)**: Computed reconciliation indicators (`reconciliationCoveragePct`, `linkedDocumentCount`, `expiredPeriodCount`, `daysSinceOldestVerification`). Withheld (`withheld_conflict` / `withheld_unavailable`) whenever official sources disagree or an official notice is unavailable.
3. **`public_submission` (`verifiedOfficial: false`)**: Discrepancy alerts or broken-link reports stored in local browser overlay (`chs_irrigation_command_area_explorer_v1`), redacted at intake, never mutating official records, and excluded from default exports.

## Ingestion Validation, Deduplication & Source Health (`ingestion.js`)

- **Adapters**: `adaptNormalizedIrrigationRecord` (supports v0.9.0 → v1.0.0 migration) and `adaptDepartmentPortalExtract` (normalizes `DD/MM/YYYY` or ISO dates without guessing missing metrics or fabricating unavailable checksums).
- **Validation**: Checks ISO calendar dates (`isValidIsoDate`), timestamp ordering (`retrievedAt >= publishedAt`, `effectiveTo >= effectiveFrom`), SHA-256 checksums on verified records, map layer `sourceName` & `scale`, jurisdiction boundaries (`checkJurisdictionBoundary`), forbidden PII keys/text, and forbidden out-of-scope claims.
- **Deduplication & Immutable Versioning**:
  - Identical semver + identical checksum → skipped (`duplicate_identical_checksum`).
  - Identical semver + differing checksum → rejected (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → moves previous active version to `archivedHistory[]` with `retrievalStatus: 'archived'`, `supersededBy`, and `previousChecksum`.
- **Source-Health Priority**:
  1. `missing_provenance`
  2. `conflicting` (side-by-side display without auto-resolution)
  3. `unavailable` (checksum preserved as `null`, schedule terms not inferred)
  4. `stale` (`lastVerifiedDate` > `90` days before reference date)
  5. `review_due_soon` (`61–90` days or clock-skew check)
  6. `healthy`

## Retention, Correction & Update Workflows

1. **Retention Workflow**: Superseded official map layers, command-area registers, and rotation notices stay archived inside `archivedHistory[]` with SHA-256 checksums and `supersededBy` links. Browser preview overrides reside strictly locally under `chs_irrigation_command_area_explorer_v1` and can be wiped via **Clear Local Overlay**.
2. **Correction Workflow**: Public discrepancy reports pass through `redactSensitiveText` (routing any masked PII to `held_sensitive`) into the editorial moderation queue (`queued` → `under_review` / `needs_official_source` / `conflict_unresolved` → `verified_for_update` → `resolved_applied`). Active conflicts cannot be marked `resolved_applied` until an official superseding notice reconciles the mismatch.
3. **Update Workflow**: Re-verify rotation notices and beneficiary circulars prior to Kharif (May–June) and Rabi (Oct–Nov), reconcile command-area registers bi-weekly, and audit stale/unavailable links weekly (>90-day staleness threshold).

## Verification

```bash
npx vitest run src/features/irrigationCommandAreaExplorer/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/irrigationCommandAreaExplorer/ src/learn/routes/irrigation-command-area-beneficiary-notice-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/irrigationCommandAreaExplorer/ src/learn/routes/irrigation-command-area-beneficiary-notice-explorer.js
npm run contracts:check
npm run build
```
