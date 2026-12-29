# Public District Shelter Home Inspection Recommendation Closure Tracker (`#5614`)

- **Issue:** `#5614` — `[NSOC26][level3][feature] Public District Shelter Home Inspection Recommendation Closure Tracker`
- **Route:** `/learn/district-shelter-home-inspection-closure-tracker` (auto-discovered via [`src/learn/routes/district-shelter-home-inspection-closure-tracker.js`](../src/learn/routes/district-shelter-home-inspection-closure-tracker.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/districtShelterHomeClosureTracker/`](../src/features/districtShelterHomeClosureTracker/)
- **Schema Version:** `1.0.0` (supports forward migration from legacy `0.9.0` without inventing missing dates or URLs)

## Problem & Out-of-Scope Boundaries

Published district shelter home inspection summaries often list corrective recommendations, but the public cannot tell whether responsible authorities later recorded action taken responses, action dates, or subsequent follow-up inspection documents verifying closure.

**Explicit out-of-scope & safety guarantees:**
- **Recommendations and verified closures are strictly separate** — a published recommendation or an authority's self-reported Action Taken Report (ATR) never counts as `verified_closure` unless linked to a distinct subsequent `follow_up_inspection_report` or `closure_verification_memo`.
- **Zero resident identity** — resident names, inmate/occupant IDs, case files, medical notes, family contacts, Aadhaar/PAN, and personal mobile numbers are blocked at ingestion, redacted on submission intake, and stripped from exports.
- **No facility safety certification, automatic approval, payment processing, or legal determination** — Civic Help Setu surfaces source-linked disclosures neutrally without certifying shelter safety or issuing legal verdicts.

## Normalized Data Models (`schemas.js`, `v1.0.0`)

| Entity Type | Key Fields |
| --- | --- |
| `authority` | `id`, `name`, `shortName`, `authorityKind`, `oversightMandate`, `stateCode`, `district`, `coveredDistricts[]`, `jurisdictionScope`, `officialPortalUrl`, `provenance` |
| `location` | `id`, `facilityCode`, `homeName`, `homeCategory`, `operatorType`, `sanctionedCapacityBand`, `stateCode`, `district`, `municipalZoneOrBlock`, `jurisdictionKey`, `authorityId`, `publicEnquiryDesk`, `provenance` |
| `effective_period` | `id`, `label`, `periodKind`, `effectiveFrom`, `effectiveTo`, `timezone`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `documentType` (`initial_inspection_summary`, `recommendation_order`, `authority_action_response`, `follow_up_inspection_report`, `closure_verification_memo`, `corrigendum`), `title`, `referenceNumber`, `authorityId`, `locationId`, `recommendationId`, `effectivePeriodId`, `inspectionDate`, `actionRecordedDate`, `followUpInspectionDate`, `archivedHistory[]`, `provenance` |
| `recommendation` | `id`, `logicalSeriesId`, `recommendationCode`, `title`, `findingCategory`, `severityBand`, `recommendationSummary`, `inspectionReferenceNumber`, `issuedDate`, `targetActionDate`, `sourceInspectionDocumentId`, `responsibleAuthorityId`, `oversightAuthorityId`, `locationId`, `effectivePeriodId`, `archivedHistory[]`, `provenance` |
| `status` | `id`, `logicalSeriesId`, `recommendationId`, `authorityId`, `locationId`, `effectivePeriodId`, `trackingState` (`recommendation_published`, `authority_response_recorded`, `follow_up_pending_verification`, `verified_closure`, `unverified`), `verifiedClosureRecorded`, `recommendationDocumentId`, `authorityResponseDocumentId`, `authorityActionDate`, `followUpInspectionDocumentId`, `followUpInspectionDate`, `supportingDocumentIds[]`, `archivedHistory[]`, `provenance` |

Every official entity carries `provenance`: `sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `checksum` (`sha256:...`) or `checksumUnavailableReason` (when upstream endpoints are unavailable), `contentHash`, `previousContentHash`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Layer Separation (`official`, `derived`, `public_submission`)

1. **`official`**: Published inspection summaries, corrective recommendations, responsible authority action responses, action dates, subsequent follow-up reports, and closure verification memos anchored to HTTPS `.gov.in` / `.nic.in` portals.
2. **`derived` (`isOfficialFact: false`, `doesNotCertifySafety: true`)**: Computed days since recommendation issued, authority response lag (`responseLagDays`), verification age (`daysSinceLastVerification`), documentation chain completeness flags, and tracking advisories — **withheld** whenever official records conflict (`withheld_conflict`), an upstream document is unavailable (`withheld_unavailable`), or provenance is missing (`withheld_missing_provenance`).
3. **`public_submission` (`verifiedOfficial: false`)**: Local civic observations or broken-link notices isolated in browser overlay storage (`civicbridge_district_shelter_home_closure_tracker_v1`) and scrubbed of resident/personal identifiers on intake.

## Ingestion Validation, Deduplication & Source-Health Checks

- **Date, Linkage & Separation Validation (`schemas.js`, `ingestion.js`)**:
  - Rejects impossible calendar dates (`2026-02-30`, non-leap `2025-02-29`), enforces chronological bounds (`retrievedAt >= publishedAt`, `lastVerifiedDate >= publishedAt`, `effectiveTo >= effectiveFrom`, `targetActionDate >= issuedDate`, `authorityActionDate >= issuedDate`, `followUpInspectionDate >= issuedDate`), validates foreign-key existence, and checks district/state jurisdiction boundaries (`checkDistrictJurisdictionBoundary`).
  - Enforces closure separation: `status` with `trackingState: 'verified_closure'` or `verifiedClosureRecorded: true` requires a distinct `followUpInspectionDocumentId` of type `follow_up_inspection_report` or `closure_verification_memo` and a valid `followUpInspectionDate`.
- **Deduplication & Immutable Archival**:
  - Identical semver + identical SHA-256 `contentHash` → skipped (`duplicate_identical_hash`).
  - Natural-key collision (`locationId + recommendationCode` or `authorityId + referenceNumber` with mismatched `logicalSeriesId`) → rejected.
  - Identical semver + altered payload → rejected (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → moves prior snapshot into `archivedHistory[]` (`retrievalStatus: 'archived'`, closed `effectiveTo`, `supersededBy`) and links `previousContentHash` + field diffs (`diffRecordVersions`).
- **Source-Health Priority**:
  1. `missing_provenance` — missing official `.gov.in`/`.nic.in` HTTPS URL, `lastVerifiedDate`, semver, or broken linkage.
  2. `conflicting` — multiple active official status records for the same recommendation disagree (preserved side-by-side).
  3. `unavailable` — upstream endpoint returned `unavailable` or `withdrawn` (checksum withheld with explanation).
  4. `stale` — `lastVerifiedDate` > `90` days old.
  5. `review_due_soon` — `61–90` days old or negative clock skew.
  6. `healthy` — verified within `60` days.

## Retention, Correction & Update Workflows

1. **Retention Workflow**:
   - **Official inspection, recommendation, authority response, and closure snapshots**: Retained permanently alongside `archivedHistory[]` and SHA-256 checksums for longitudinal civic accountability.
   - **Derived indicators**: Computed ephemerally at read time (`isOfficialFact: false`), never stored as official closure decisions.
   - **Public submissions**: Scrubbed of resident/personal identifiers at intake, excluded from default CSV/JSON exports, and retained locally up to `180` days pending editorial verification.
   - **Resident & sensitive data**: **Zero retention** — rejected at ingestion, redacted on submission intake (`held_sensitive`), and stripped recursively from exports.
2. **Correction Workflow**:
   - Public observations and broken-link reports submitted via **Moderation & Public Submissions** undergo automatic resident-identity redaction; matches enter `held_sensitive`.
   - `Editorial Moderator / Reviewer` triages items against an official `.gov.in` / `.nic.in` record (`under_review` → `verified_for_update`), and `Tracker Registry Editor` publishes a higher-semver update (`resolved_applied`), archiving prior snapshots in `archivedHistory[]`.
   - Conflicting authority vs. committee disclosures remain side-by-side under `conflict_unresolved` until resolved by an official corrigendum or subsequent follow-up inspection document.
3. **Update Workflow**:
   - Scheduled source-health scans flag records at `>60` days (`review_due_soon`) and queue `>90` day records (`stale`) or upstream outages (`unavailable`) without inferring closure status.
4. **Public Exports**:
   - Both CSV (neutralizing spreadsheet formula prefixes `=`, `+`, `-`, `@`, `\t`, `\r`) and JSON exports preserve `sourceName`, `sourceUrl`, `referenceNumber`, `documentVersion`, `checksum` / `checksumUnavailableReason`, `retrievedAt`, `lastVerifiedDate`, `retentionPolicy`, and `disclaimer` (`OUT_OF_SCOPE_NOTICE`).

## Verification Commands

```bash
npx vitest run src/features/districtShelterHomeClosureTracker/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtShelterHomeClosureTracker/ src/learn/routes/district-shelter-home-inspection-closure-tracker.js
npm run lint:security
npm run contracts:check
npm run build
```
