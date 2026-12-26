# Public Works Completion Certificate and Defect Liability Period Disclosure Explorer (`#5599`)

## Overview
- **Issue**: `#5599` — `[NSOC26][level3][feature] Public Works Completion Certificate and Defect Liability Period Disclosure Explorer`
- **Route**: `/learn/public-works-completion-dlp-explorer` (auto-discovered via [`src/learn/routes/public-works-completion-dlp-explorer.js`](../src/learn/routes/public-works-completion-dlp-explorer.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or locale files)
- **Feature Module**: [`src/features/publicWorksCompletionDlpExplorer/`](../src/features/publicWorksCompletionDlpExplorer/)
- **Schema Version**: `1.0.0` (supports deterministic migration from legacy `0.9.0`)

## Out-of-Scope Guarantees
- **No automatic government submissions** — browser state stays strictly local.
- **No legal determinations or irregularity verdicts** — missing or unavailable completion certificates are explicitly presented as neutral absence of linked records, never proof of irregularity or contractor default.
- **No claims of official endorsement** — illustrative records model the normalized schema using authentic HTTPS `.gov.in` / `.nic.in` portal references; always confirm live records directly on the official authority portal.

## Normalized Entity Schemas (`schemas.js`, v1.0.0)
Every entity includes `schemaVersion`, `logicalSeriesId`, `dataLayer` (`official`, `derived`, or `community`), `effectiveFrom`, `effectiveTo`, immutable `archivedHistory[]`, and `provenance` (`sourceName`, `sourceUrl`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `retrievalStatus`, `checksum` / `checksumUnavailableReason`, `supersedesRecordId`, `supersededBy`).

| Entity Type | Purpose & Key Relationships |
| --- | --- |
| `authority` | Contracting, supervising, or receiving maintenance authority (`stateCode`, `district`, `ulbOrBlock`, `jurisdictionScope`: `local` or `statewide`, HTTPS `portalUrl`) |
| `jurisdiction` | Coarse public geographic boundary (`stateCode`, `district`, `ulbOrBlock`, `wardOrZone`, `corridorOrAssetArea`, deterministic `jurisdictionKey`, `geographicBasisDocumentId` — never private addresses or exact coordinates) |
| `work_order` | Public work order & tender award (`workOrderNumber`, `tenderReferenceId`, `authorityId`, `jurisdictionId`, `workCategory`, `awardEffectiveDate`, `stipulatedCompletionDate`, `actualCompletionDate`, separate `workOrderStatus`, `completionCertificateStatus`, `dlpStatusContractFact`, `handoverStatus`) |
| `completion_certificate` | Official provisional, partial, substantive, or final completion certificate (`workOrderId`, `certificateNumber`, `certificateType`, `issuedDate`, `effectiveCompletionDate`, `punchListPending`, `linkedInspectionIds[]`) |
| `inspection_record` | Departmental/QC/DLP/handover inspection (`workOrderId`, `inspectionNumber`, `inspectionStage`, `inspectionDate`, `outcome`, `observationsSummary`, `rectificationDeadline`) |
| `defect_liability_clause` | Pure contract DLP terms (`workOrderId`, `clauseReference`, `dlpDurationMonths`, `dlpStartBasis`, `contractualDlpStartDate`, `contractualDlpEndDate`, `securityDepositRetentionRule`, `responsiblePartyDuringDlp`) |
| `maintenance_handover` | Post-completion / post-DLP maintenance transfer order (`workOrderId`, `handoverOrderNumber`, `handoverPhase`, `fromAuthorityId`, `toAuthorityId`, `toJurisdictionId`, `interAgencyTransferAuthorized`, `handoverEffectiveDate`, `maintenanceWingTitle`) |
| `derived_assessment` | Non-official analytical notes (`dataLayer: 'derived'`, `isOfficialFact: false`) |

### Jurisdiction Boundary Validation (`checkJurisdictionBoundary`)
- Verifies that every work order's authority matches the target state and district (allowing `jurisdictionScope: 'statewide'` divisions within the same state).
- Verifies post-completion maintenance handover targets across authorities, distinguishing authorized state-to-local inter-agency handovers (`inter_agency_transfer`) from out-of-state or out-of-district boundary mismatches.

### Versioned Records, Effective Dates & Immutable History
- `migrateRecordToCurrentVersion()` upgrades legacy `0.9.0` records to `1.0.0` without inferring missing completion dates, DLP durations, or handover statuses.
- `ingestBatch()` enforces immutable version semantics:
  - Identical `(entityType, logicalSeriesId, documentVersion)` + identical SHA-256 hash → skipped as duplicate.
  - Identical version + altered content → **rejected** (`immutable_version_collision`).
  - Lower semver → **rejected** (`version_regression`).
  - Higher semver → snapshots the active record into `archivedHistory[]` (`retrievalStatus: 'archived'`, `supersededBy`, closed `effectiveTo`) and preserves `previousChecksum`.
- `diffRecordVersions()` exposes deterministic field-level changes between archived and active versions.

## Layer Separation & Derived Timeline Rules (`explorerEngine.js`)
1. **`official`**: Verbatim authority, jurisdiction, work order, completion certificate, inspection, DLP clause, and handover contract facts.
2. **`derived`**: Computed DLP end dates (`addCalendarMonthsIso`), remaining DLP days, missing-certificate neutral notices, and handover gap checks (`isOfficialFact: false`). Derived dates are **withheld** whenever inputs are missing, conflicting, or unavailable.
3. **`community`**: Sanitized citizen/public notes (`verifiedOfficial: false`), isolated in the Editorial Review & Community tab and excluded from default exports.

## Ingestion Adapters, Deduplication & Source Health (`ingestion.js`)
- **`adaptNormalizedFeedRecord`**: Normalizes v0.9.0 / v1.0.0 feeds and seals FIPS 180-4 SHA-256 hashes.
- **`adaptPortalExtractRecord`**: Maps flat e-procurement / municipal portal extracts (`DD/MM/YYYY` or ISO dates) without guessing missing dates or DLP values.
- **Source-Health Priority**:
  1. `missing_provenance` — missing HTTPS `.gov.in`/`.nic.in` source URL, dates, or semver.
  2. `conflicting` — active official records disagree on CC date/type, DLP duration/responsibility, or receiving handover authority (rendered side-by-side).
  3. `unavailable` — `retrievalStatus` is `unavailable` or `withdrawn` (retains prior metadata without inference).
  4. `stale` — `lastVerifiedDate` older than `90` days.
  5. `review_due_soon` — `61–90` days since `lastVerifiedDate` (or negative clock-skew timestamp).
  6. `current` — verified within `60` days.

## Editorial Review Queue & Privacy Controls (`privacy.js`)
- **Review Categories**: `conflict`, `stale_record`, `missing_or_unavailable_source`, `jurisdiction_boundary_mismatch`, `community_correction`, and `sensitive_redaction_hold`.
- **State Machine (`ALLOWED_REVIEW_TRANSITIONS`)**: Enforces valid transitions with append-only `auditTrail` entries; unknown roles fail closed to `public_viewer`.
- **PII Protection**: Automatically redacts emails, Aadhaar (spaced & compact), PAN, IFSC, UPI IDs, Indian phone numbers, bearer tokens, labeled personal names (`Engineer:`, `Resident:`, `JE:`, etc.), honorific names, and long numeric IDs. Rejects forbidden PII and out-of-scope verdict keys at validation and strips them recursively from exports.
- **CSV / JSON Safety**: Neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) and excludes unverified community submissions from JSON exports by default.

## Accessible Mobile & Low-Bandwidth Support
- **Low-Bandwidth View Toggle** (and automatic detection of `navigator.connection.saveData`): hides non-essential KPI grid chrome and multi-column cards in favor of a compact plain-text disclosure brief (`buildLowBandwidthProjectBrief`) and linear tables.
- **Mobile & Accessibility**: Single `<h1>`, `role="tablist"` with keyboard Arrow/Home/End navigation, `min-height: 44px` interactive controls, card-stacked mobile table cells (`@media (max-width: 480px)`), high-contrast dark/light theme tokens, `aria-live="polite"` status updates, and `@media (prefers-reduced-motion: reduce)`.

## Maintenance Procedures & Cadence
1. **Work Orders & Completion Certificates**: Reconcile weekly against linked municipal/PWD portals; attach new versions with incremented semver rather than overwriting prior snapshots.
2. **Stale Record Triage (>90 days)**: Review queued `stale_record` items bi-weekly, re-verify source URLs, and update `lastVerifiedDate` via a new versioned snapshot if content changed.
3. **Conflict & Unavailable Source Handling**: Keep conflicting disclosures side-by-side (`conflict_unresolved`) until an official corrigendum or superseding certificate is published; log upstream outages (`HTTP 503`/`404`) as `unavailable` without guessing dates.
4. **Community Submission & PII Audit**: Triage `sensitive_redaction_hold` items before moving to `under_review`; purge local sandbox storage via the Reset Sandbox control when testing on shared devices.

## Verification Commands
```bash
npx vitest run src/features/publicWorksCompletionDlpExplorer/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npx eslint src/features/publicWorksCompletionDlpExplorer/ src/learn/routes/public-works-completion-dlp-explorer.js
npm run build
```
