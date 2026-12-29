# Public Municipal Lake Restoration Contract, Water Quality & Public Access Timeline (`#5626`)

- **Issue:** `#5626` — `[NSOC26][level3][feature] Public Municipal Lake Restoration Contract, Water Quality and Public Access Timeline`
- **Route:** `/learn/municipal-lake-restoration-timeline` (auto-discovered via [`src/learn/routes/municipal-lake-restoration-timeline.js`](../src/learn/routes/municipal-lake-restoration-timeline.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `src/features/lakeReview/`)
- **Feature Module:** [`src/features/municipalLakeRestorationTimeline/`](../src/features/municipalLakeRestorationTimeline/)
- **Schema Version:** `1.0.0` (supports forward migration from legacy `0.9.0` without fabricating missing dates, sample dates, or URLs)

## Problem & Out-of-Scope Boundaries

Municipal lake restoration records are commonly fragmented across public works contracts, engineering milestone reports, State Pollution Control Board (SPCB) water quality bulletins, restoration advisories, public access restriction notices, and maintenance handover documents.

**Explicit out-of-scope guarantees:**
- **No ecological recovery certification** — monitoring readings always preserve sample date, sampling point, lab attribution, units, and source link, and never independently certify ecological recovery or recreational safety.
- **No legal rights adjudication or compliance certification** — conflicting official notices (e.g., municipal reopening vs. wetland authority buffer advisory) are displayed neutrally side-by-side.
- **No automatic official application submissions** — read-only informational timeline with segregated local observation notes.
- **Illustrative reference catalog** — bundled records model the `v1.0.0` normalized schema using public `.gov.in` / `.nic.in` domains; always confirm live tenders, water quality reports, and access notices directly on the issuing authority portal.

## Normalized Data Model (`schemas.js`, `v1.0.0`)

| Entity Type | Key Fields |
| --- | --- |
| `authority` | `id`, `logicalSeriesId`, `name`, `shortName`, `authorityKind` (`municipal_corporation`, `lake_development_authority`, `state_pollution_control_board`, `state_wetland_authority`, `public_works_agency`), `jurisdictionId`, `officialPortalUrl`, `coveredLakeCodes[]`, `provenance` |
| `jurisdiction` | `id`, `logicalSeriesId`, `stateCode`, `stateName`, `district`, `municipality`, `wardOrZone`, `basinName`, `scopeLevel` (`state`, `district`, `municipal`, `ward_zone`, `basin`), `jurisdictionKey`, `provenance` |
| `programme` | `id`, `logicalSeriesId`, `facilityCode`, `name`, `facilityKind` (`municipal_lake`, `urban_wetland`, `lake_rejuvenation_programme`), `authorityId`, `jurisdictionId`, `watershedOrBasin`, `estimatedAreaHectares`, `projectStage`, `doesNotCertifyEcologicalRecovery`, `archivedHistory[]`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `documentType` (`works_contract`, `milestone_certificate`, `water_quality_report`, `restoration_notice`, `public_access_notice`, `maintenance_handover`, `corrigendum`, `withdrawal_notice`), `title`, `summary`, `authorityId`, `programmeId`, `jurisdictionId`, `effectivePeriod`, `waterQuality` (`sampleDate`, `sampleWindowEnd`, `samplingPointLabel`, `labAttribution`, `testingAgency`, `parameters[]`, `doesNotCertifyRecovery`), `accessDetails` (`accessState`, `restrictedZones[]`, `permittedActivities[]`, `restrictionReason`), `contractDetails` (`workScope`, `milestoneName`, `milestoneStatus`, `handoverAgency`, `sanctionedAmountInr`, `reportedCompletionPct`), `legalAmbiguityNote`, `archivedHistory[]`, `provenance` |
| `status` | `id`, `logicalSeriesId`, `authorityId`, `programmeId`, `jurisdictionId`, `statusDomain` (`contract_milestone`, `water_quality_disclosure`, `public_access`, `maintenance_handover`), `statusCode`, `label`, `effectivePeriod`, `supportingDocumentIds[]`, `doesNotCertifyEcologicalRecovery`, `archivedHistory[]`, `provenance` |

Every authority-published record includes:
- **`provenance`**: `sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt` (UTC ISO-8601), `reviewDate`, `documentVersion` (strict semver `MAJOR.MINOR.PATCH`), `retrievalStatus`, `availabilityNote`, `checksum` (`sha256:...`) or `checksumUnavailableReason`, `contentHash`, `previousContentHash`, `supersedesRecordId`, and `supersededBy`.
- **`effectivePeriod`**: `startDate`, `endDate`, `periodKind`, `isOngoing`, and `label`.

### Jurisdiction Matching (`matchJurisdictionScope`)
Validates whether an issuing authority covers the target lake/document jurisdiction across `state`, `district`, `basin`, `municipal`, and `ward_zone` boundaries. Cross-state, cross-district, cross-basin, cross-municipality, or cross-ward mismatches fail validation during ingestion.

### Version History & Comparison (`compareSemver`, `compareRecordVersions`, `diffRecordVersions`)
- Deterministic FIPS 180-4 SHA-256 content hashing runs synchronously across Node, SSR, jsdom, and browser runtimes.
- Higher semantic version updates archive the prior snapshot in `archivedHistory[]` (`retrievalStatus: 'archived'`, closed `effectivePeriod.endDate`, `supersededBy`), link `previousContentHash`, and compute field-level diffs (including `effectivePeriod.*`, `waterQuality.parameters.<code/>`, `contractDetails.*`, `accessDetails.*`, and `provenance.*`).

## Three-Layer Separation & Privacy-by-Design (`privacy.js`)

1. **`official`**: Authority-published contracts, milestones, water quality bulletins, restoration/access notices, and handover documents anchored to approved HTTPS `.gov.in` / `.nic.in` / `.org.in` / `.ac.in` / `.edu.in` / `.res.in` portals.
2. **`derived` (`isOfficialFact: false`, `doesNotCertifyEcologicalRecovery: true`)**: Computed review ages, KPI counts, and comparison summaries — **withheld** whenever records are `conflicting`, `unavailable`, or `missing_provenance`.
3. **`user_observation` (`verifiedOfficial: false`)**: Stored exclusively in the SSR-safe local browser overlay (`civicbridge_municipal_lake_restoration_timeline_v1`) with zero initial writes on page load. Auto-redacts emails, Aadhaar, PAN, IFSC, Indian phone numbers, vehicle plates, bearer/JWT tokens, and labeled names/addresses (`held_sensitive`). Never mutates official records and is **excluded from default exports**.

## Source Ingestion, Deduplication & Health States (`ingestion.js`)

- **Validation**: Schema completeness, real calendar dates (rejecting `2026-02-30` / non-leap `2025-02-29`), timestamp ordering (`retrievedAt >= publishedAt`, `reviewDate >= publishedAt`, `endDate >= startDate`), future retrieval timestamp rejection, water quality `sampleDate` + parameter bounds (e.g. pH `0–14`), public access notice `effectivePeriod.startDate`, foreign-key integrity, jurisdiction scope match, forbidden PII keys, embedded PII text, and forbidden out-of-scope claims (`ecologicalRecoveryCertified`, etc.).
- **Deduplication**:
  - Identical semver + identical SHA-256 `contentHash` → `duplicate_skipped` (`duplicate_identical_hash`).
  - Natural-key collision across distinct `logicalSeriesId` → `rejected` (`natural_key_collision`).
  - Identical semver + altered payload → `rejected` (`immutable_version_collision`).
  - Lower semver → `rejected` (`version_regression`).
  - Higher semver → `superseded` (prior version preserved in `archivedHistory[]` with diff).
- **Explicit Health State Priority**:
  1. `missing_provenance` — missing official HTTPS URL, review date, semver, water quality `sampleDate`, access notice `effectivePeriod.startDate`, or broken link.
  2. `conflicting` — multiple active official statuses disagree for the same lake and domain (preserved side-by-side).
  3. `unavailable` — upstream endpoint returned `unavailable` or `withdrawn` (checksum withheld with explanation).
  4. `stale` — `reviewDate` > `90` days old or active notice `effectivePeriod.endDate` has passed.
  5. `review_due_soon` — `61–90` days old or negative clock-skew anomaly.
  6. `healthy` — reviewed within `60` days with complete provenance.

## Human Editorial Update Process

1. **Detection & Intake**: Source-health checks automatically queue `conflicting`, `stale`, `unavailable`, `missing_provenance`, and `legal_ambiguity` records (e.g., documents citing tribunal/court boundary disputes). User observations are triaged separately; personal-identifier triggers move items to `held_sensitive`, and legal/court-dispute text moves items to `legal_review_required`.
2. **Triage & Review (`ALLOWED_REVIEW_TRANSITIONS`, RBAC preview)**:
   - `Public Viewer`: Read timeline, inspect provenance, compare lakes/diffs, export official/derived bundles, submit de-identified observations.
   - `Human Editorial Reviewer`: Above + view queue, triage/verify items (`queued` → `under_review` → `needs_official_source` / `conflict_unresolved` / `held_sensitive` / `legal_review_required` / `verified_for_update` / `rejected`), view non-PII audit trail.
   - `Timeline Registry Editor` / `Repository Maintainer`: Above + run ingestion batches, resolve items via higher-semver corrigendum (`resolved_by_corrigendum`), opt-in export of segregated `separateUserObservations`.
   - *Production note*: Enforce RBAC authorization server-side using verified identity claims.
3. **Publishing Updates**: Never overwrite prior snapshots in place. Publish updates as a higher semantic version linked to the issuing authority portal URL, recording `retrievedAt`, `reviewDate`, and rationale. Keep unresolved conflicts side-by-side until an official corrigendum supersedes them.
4. **Update Cadence**: Re-verify active contracts and access notices at least every 60 days (`>60d` flags `review_due_soon`, `>90d` flags `stale`), and check monitoring bulletins upon publication.

## Exportable Evidence Bundles

- **JSON Evidence Bundle** (`exportEvidenceBundleJson`): Includes `bundleMeta`, `disclaimer`, `doesNotCertifyEcologicalRecovery: true`, `healthSummary`, `officialRecords`, `derivedSummary`, and `provenanceIndex`. Excludes user observations by default (authorized roles may opt in under a segregated `separateUserObservations` field).
- **CSV Evidence Export** (`exportEvidenceBundleCsv`): Applies formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) and retains `recordId`, `dataLayer`, `lakeName`, `facilityCode`, `jurisdiction`, `authority`, `documentType`, `referenceNumber`, `version`, `sampleDate`, `effectiveFrom`, `effectiveTo`, `accessOrMilestoneState`, `healthState`, `sourceUrl`, `retrievedAt`, `reviewDate`, `checksum`, `checksumUnavailableReason`, and `disclaimer`.

## Verification Commands

```bash
npx vitest run src/features/municipalLakeRestorationTimeline/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalLakeRestorationTimeline/ src/learn/routes/municipal-lake-restoration-timeline.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalLakeRestorationTimeline/ src/learn/routes/municipal-lake-restoration-timeline.js
npm run contracts:check
npm run build
```
