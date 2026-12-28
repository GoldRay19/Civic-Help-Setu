# Public School Infrastructure Repair Budget and Work Progress Traceability Portal (`#5601`)

- **Issue:** `#5601` — `[NSOC26][level3][feature] Public School Infrastructure Repair Budget and Work Progress Traceability Portal`
- **Route:** `/learn/public-school-repair-traceability-portal` (auto-discovered via [`src/learn/routes/public-school-repair-traceability-portal.js`](../src/learn/routes/public-school-repair-traceability-portal.js); zero changes to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or locale files)
- **Feature Module:** [`src/features/publicSchoolRepairTraceabilityPortal/`](../src/features/publicSchoolRepairTraceabilityPortal/)
- **Schema Version:** `1.0.0` (with deterministic migration from `0.9.0`)

## Purpose & Out-of-Scope Boundaries

Parents and school communities frequently encounter a repair announcement or partial portal summary without being able to connect approved funds, e-procurement notices, contractor work orders, measurement progress certificates, and final completion evidence. This portal renders a school-level public record graph linking all five stages while preserving strict source provenance and last-verified dates for every material claim.

**Out of scope:**
- **No automatic government submissions** — all browser state stays strictly local.
- **No legal determinations or irregularity findings** — missing completion certificates or unspent balances are presented neutrally as pending uploads, ongoing work, or tranche timing lags, never proof of irregularity or fraud.
- **No claims of official government endorsement** — official links target authentic HTTPS `.gov.in` / `.nic.in` portals while sample works and rupee figures in `dataset.js` are labelled illustrative reference data.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-school-repair-traceability-portal.js` | Collision-free auto-discovered `/learn` route entry |
| `src/features/publicSchoolRepairTraceabilityPortal/schemas.js` | Normalized entity models, SHA-256 canonical sealing, jurisdiction boundary validator, v0.9.0 -> v1.0.0 migration, out-of-scope guards |
| `src/features/publicSchoolRepairTraceabilityPortal/privacy.js` | Zero child/staff PII key blockers, automated text redaction, HTTPS `.gov.in`/`.nic.in`/`.edu.in`/`.ac.in` URL guard, RBAC transitions, formula-safe CSV/JSON export |
| `src/features/publicSchoolRepairTraceabilityPortal/dataset.js` | Multi-state reference dataset (`MH`, `KA`, `TN`, `UP`, `OD`) covering complete immutable history, active conflict, unavailable source, stale >90d, and neutral ongoing work |
| `src/features/publicSchoolRepairTraceabilityPortal/ingestion.js` | Portal extract & normalized feed adapters, schema/boundary validation, hash deduplication, immutable archival on version bump, conflict & stale source-health monitor, editorial queue |
| `src/features/publicSchoolRepairTraceabilityPortal/traceabilityEngine.js` | 5-stage directed graph builder, strictly separated derived values & labelled `[ESTIMATE]` metrics, material-claims provenance registry, search/filters, low-bandwidth brief |
| `src/features/publicSchoolRepairTraceabilityPortal/storage.js` | SSR-safe browser `localStorage` overlay (`civicbridge_school_repair_traceability_v1`) |
| `src/features/publicSchoolRepairTraceabilityPortal/PublicSchoolRepairTraceabilityPortal.jsx` | Accessible 5-tab UI with keyboard navigation, explicit conflict/unavailable/stale UI states, source inspector, and Low-Bandwidth mode |
| `src/features/publicSchoolRepairTraceabilityPortal/portal.css` | Theme-aware responsive styles, 44px touch targets, stacked mobile tables, and reduced-motion support |

## Documented Data Schemas (`v1.0.0`)

Every official entity carries `schemaVersion`, `entityType`, `logicalSeriesId`, `dataLayer`, `archivedHistory[]`, and `provenance` (`sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `retrievalStatus`, `contentHash`, `previousContentHash`, `supersedesRecordId`, `supersededBy`).

| Entity Type | Key Fields & Relationships |
| --- | --- |
| `authority` | `id`, `name`, `authorityKind`, `stateCode`, `district`, `jurisdictionScope` (`union`/`state`/`district`/`municipal_or_block`), `coveredDistricts[]`, `officialPortalUrl` |
| `jurisdiction` | `id`, `jurisdictionKey` (`state/district/block`), `stateCode`, `district`, `blockOrWard`, `urbanRuralScope`, `authorityIds[]` |
| `school` | `id`, `udiseCode` (institutional code only), `schoolName`, `managementType`, `jurisdictionId`, `authorityId`, `smcDisclosureChannel` |
| `sanctioned_work` | `id`, `schoolId`, `authorityId`, `jurisdictionId`, `schemeName`, `financialYear`, `workCategory`, `sanctionOrderNumber`, `sanctionDate`, `effectiveFrom`, `effectiveTo`, `sanctionedAmountInr`, `releasedAmountInr`, `utilizedAmountInr`, `estimatedUnitRateCostInr`, `workStatus`, `archivedHistory[]` |
| `procurement_notice` | `id`, `sanctionedWorkId`, `schoolId`, `tenderReferenceNumber`, `procurementMethod`, `publishedAt`, `bidClosingDate`, `awardDate`, `estimatedTenderValueInr`, `awardedContractValueInr`, `procurementStatus` |
| `contractor_disclosure` | `id`, `sanctionedWorkId`, `procurementNoticeId`, `contractorLegalEntityName` (corporate/cooperative entity only), `workOrderNumber`, `workOrderDate`, `stipulatedCompletionDate`, `defectLiabilityPeriodMonths`, `disclosureStatus` |
| `progress_certificate` | `id`, `sanctionedWorkId`, `contractorDisclosureId`, `certificateNumber`, `milestoneStage`, `inspectionDate`, `physicalProgressPct`, `certifiedBillAmountInr`, `isEstimatedProgress`, `qualityCheckOutcome` |
| `completion_record` | `id`, `sanctionedWorkId`, `contractorDisclosureId`, `completionCertificateNumber`, `completionType` (`not_issued`/`partial`/`provisional`/`substantive`/`final`/`unavailable`/`withdrawn`), `completionDate`, `finalCertifiedExpenditureInr`, `handoverToSchoolStatus`, `linkedProgressCertificateIds[]` |

### Directed Graph Relations
`school --[SANCTIONED_FOR_SCHOOL]--> sanctioned_work --[TENDERED_UNDER]--> procurement_notice --[AWARDED_TO_CONTRACTOR]--> contractor_disclosure --[MEASURED_BY_PROGRESS]--> progress_certificate --[COMPLETED_BY_RECORD]--> completion_record`

## Data Layer Separation & Estimate Labelling

1. **`official`**: Verbatim authority, jurisdiction, school, sanction, procurement, contractor corporate disclosure, measurement progress, and completion records anchored to HTTPS government portals.
2. **`derived` (`isOfficialFact: false`)**: Computed 5-stage graph completeness, budget-to-utilization balances, and schedule-rate benchmarks. All computed estimates carry `isEstimate: true` and visible `[ESTIMATE — DERIVED]` badges, and are **withheld** whenever active official records conflict or a linked source is unavailable.
3. **`community` (`verifiedOfficial: false`)**: Parent/SMC observations stored separately in browser overlay storage, redacted on intake, and excluded from CSV and default JSON exports.

## Ingestion, Versioning & Source-Health Rules

- **Adapters (`ingestion.js`)**: `adaptNormalizedSchoolGraphRecord` (migrates `0.9.0` -> `1.0.0`) and `adaptStatePortalExtract` (normalizes `DD/MM/YYYY` or ISO dates and optional lakh figures without guessing missing fields).
- **Immutable History & Deduplication**:
  - Identical semver + identical SHA-256 digest -> skipped (`duplicate_identical_hash`).
  - Identical semver + modified payload -> rejected (`immutable_version_collision`).
  - Lower semver -> rejected (`version_regression`).
  - Higher semver -> snapshots active record into `archivedHistory[]` (`retrievalStatus: 'archived'`, `supersededBy`, closed `effectiveTo`) and preserves `previousContentHash`.
- **Jurisdiction Boundaries**: `checkJurisdictionBoundary` validates state & district alignment between school, governing authority, and work records, rejecting cross-state or unauthorized cross-district mismatches.
- **Source-Health Priority**:
  1. `missing_provenance`
  2. `conflicting` (side-by-side display + editorial review queue item)
  3. `unavailable` (retains prior baseline, withholds derived completion figures)
  4. `stale` (`lastVerifiedDate` > `90` days before reference date)
  5. `review_due_soon` (`61–90` days or future clock skew)
  6. `healthy`

## Privacy & Child/Staff Protection Policy

- Blocks `studentName`, `childName`, `apaarId`, `penId`, `rollNumber`, `parentName`, `teacherName`, `principalName`, `headmasterName`, `staffName`, `aadhaar`, `pan`, `bankAccount`, `ifsc`, `upiId`, `phone`, `email`, `homeAddress`, `gpsCoordinates`, `otp`, and document blobs recursively at ingestion and export.
- Redacts embedded emails, phone numbers, 12-digit Aadhaar/APAAR numbers, student/staff codes, PAN, IFSC, UPI IDs, labeled person fields (`Student:`, `Teacher:`, `Headmaster:`, `Principal:`, `Parent:`), and honorific names before storing community observations or reviewer notes.
- Neutralizes CSV formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Maintenance Procedures & Update Cadence

1. **Sanctions, Tenders & Progress Certificates**: Reconcile monthly against state Samagra Shiksha / e-Procurement portals; publish revisions by incrementing `documentVersion` so prior snapshots remain auditable in `archivedHistory[]`.
2. **Stale Record Sweep (>90 days)**: Review queued `stale_record` entries weekly, re-verify the linked `.gov.in` / `.nic.in` disclosure, and ingest a refreshed versioned snapshot.
3. **Conflict & Outage Handling**: Never auto-overwrite contradictory portal figures; keep conflicting records side-by-side under `conflict_unresolved` until an official corrigendum or joint measurement order resolves the discrepancy. Log unreachable endpoints as `unavailable` without estimating completion.
4. **Community Intake & Privacy Audit**: Triage `sensitive_redaction_hold` items before moving to `under_review`; run quarterly regex/key-block audits against sample inputs.
5. **Pre-Merge Verification**:

```bash
npx vitest run src/features/publicSchoolRepairTraceabilityPortal/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicSchoolRepairTraceabilityPortal/ src/learn/routes/public-school-repair-traceability-portal.js
npm run lint:security
npm run contracts:check
npm run build
```
