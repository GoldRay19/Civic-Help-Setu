# Public Municipal Building Plan Approval Notice and Revision History Explorer (`#5611`)

- **Issue:** `#5611` — `[NSOC26][level3][feature] Public Municipal Building Plan Approval Notice and Revision History Explorer`
- **Route:** `/learn/municipal-building-plan-approval-notice-explorer` (auto-discovered via [`src/learn/routes/municipal-building-plan-approval-notice-explorer.js`](../src/learn/routes/municipal-building-plan-approval-notice-explorer.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/municipalBuildingPlanHistoryExplorer/`](../src/features/municipalBuildingPlanHistoryExplorer/)
- **Schema Version:** `1.0.0` (with deterministic migration from `0.9.0`)

## Purpose & Out-of-Scope Boundaries

Municipal building plan sanctions are frequently amended, renewed, supplemented by plinth/commencement certificates, inspected during construction, or superseded by revised approvals. Residents checking public records often see isolated notices without knowing whether a prior sanction has been superseded or modified.

This explorer organizes public municipal building plan disclosures into a provenance-backed timeline while preserving explicit non-determination and publication-permission boundaries:

- **No automatic approval, certification, payment processing, or legal determination by Civic Help Setu** — enforced in UI notices, export disclaimers, and schema validation (`assertNoForbiddenOutOfScopeClaims`). Missing renewals or conflicting notices never declare a building legal or illegal.
- **Publication-permitted disclosure only** — detailed architectural drawings, scrutiny notes, or restricted annexures are omitted when `publicationPermitted === false`, exposing only permitted metadata, condition titles, provenance, and issuing authority referral channels (`enforcePublicationBoundary`).
- **Zero owner/applicant PII** — personal owner names, applicant contacts, Aadhaar, PAN, IFSC, UPI, and residential occupant details are blocked at ingestion and masked on public submission intake.

## Normalized Data Models (`schemas.js`, v1.0.0)

| Entity Type | Key Fields & Linkage |
| --- | --- |
| `authority` | `id`, `name`, `shortCode`, `authorityKind`, `stateCode`, `district`, `ulbName`, `jurisdictionScope`, `coveredDistricts[]`, `coveredUlbs[]`, `portalUrl`, `grievanceChannel`, `provenance` |
| `location` | `id`, `planCaseId`, `authorityId`, `stateCode`, `district`, `ulbName`, `wardOrZone`, `surveyOrPlotReference`, `landUseZone`, `disclosableScope`, `jurisdictionKey`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `planCaseId`, `authorityId`, `locationId`, `effectivePeriodId`, `documentCategory`, `title`, `approvalNumber`, `revisionSequence`, `publicationPermitted`, `publicationRestrictionNote`, `sanctionedScaleSummary`, `reportedFloorsCount`, `issuedConditions[]`, `inspectionSummary`, `inspectionOutcome`, `supersedesDocumentId`, `supersededByDocumentId`, `archivedHistory[]`, `provenance` |
| `effective_period` | `id`, `planCaseId`, `authorityId`, `periodKind`, `effectiveFrom`, `effectiveTo`, `timezone` (`Asia/Kolkata`), `extensionRef`, `provenance` |
| `status` | `id`, `planCaseId`, `authorityId`, `locationId`, `effectivePeriodId`, `lifecycleState`, `activeDocumentId`, `supersededDocumentIds[]`, `statusSummary`, `provenance` |
| `plan_case` | `id`, `caseNumber`, `projectTitle`, `buildingCategory`, `proposedFloorsOrScale`, `authorityId`, `locationId`, `statusId`, `effectivePeriodIds[]`, `documentIds[]`, `provenance` |

Every official record stores `provenance`: `sourceName`, `sourceUrl` (HTTPS `.gov.in` / `.nic.in`), `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion` (semver), `checksum` (pure-JS FIPS 180-4 SHA-256 hex, or `null` with `checksumUnavailableReason` when unreachable), `previousChecksum`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Layer Separation (`explorerEngine.js`)

1. **`official`**: Authority-issued approval notices, revised plans, renewals, commencement certificates, inspection summaries, permitted conditions, and effective periods. Superseded notices remain visible with explicit `Superseded by <ref>` badges and version diffs (`diffRecordVersions`).
2. **`derived` (`isOfficialFact: false`)**: Computed timeline summaries (total notices, revisions, superseded count, inspections, permitted conditions, verification age). Withheld (`withheld_conflict` / `withheld_unavailable`) whenever official disclosures conflict or a linked portal document is unavailable.
3. **`public_submission` (`verifiedOfficial: false`)**: Resident observations stored separately in browser local overlay (`chs_municipal_building_plan_explorer_v1`), redacted at intake, never mutating official disclosures, and excluded from default exports.

## Ingestion Validation, Deduplication & Source Health (`ingestion.js`)

- **Adapters**: `adaptNormalizedPlanRecord` (v0.9.0 → v1.0.0 migration + SHA-256 seal) and `adaptMunicipalPortalExtract` (`DD/MM/YYYY` or ISO dates, zero guessed floors/dates).
- **Validation & Linkage**: Verifies real calendar dates (`2026-02-30` rejected), chronological timestamp order (`publishedAt <= retrievedAt`, `publishedAt <= lastVerifiedDate`, `effectiveFrom <= effectiveTo`), valid `authorityId` + `locationId` + state/district/municipality boundary linkage (`checkJurisdictionBoundary`), publication-restriction compliance, zero PII keys, and zero out-of-scope claims.
- **Deduplication & Immutable Archival**:
  - Identical `(entityType, logicalSeriesId, documentVersion)` + identical SHA-256 → skipped (`duplicate_identical_hash`).
  - Same version + altered content → quarantined under `conflict_unresolved` (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → moves prior active record into `archivedHistory[]` (`retrievalStatus: 'archived'`, `supersededBy`) with `previousChecksum` preserved.
- **Source-Health Priority**: `missing_provenance` > `conflicting` > `unavailable` > `stale` (`>90` days) > `review_due_soon` (`61–90` days or clock skew) > `healthy` (`<=60` days).

## Retention, Correction & Update Workflows (`privacy.js`)

1. **Retention & Archival**: Superseded building plan approvals, prior revision drafts, inspection summaries, and stay/revocation orders are retained immutably in `archivedHistory[]` and timeline chains so residents can always inspect what notice was superseded and when. Browser overlay data stays local and can be cleared via **Reset Local Overlay**.
2. **Correction & Moderation Workflow**:
   - Resident submissions are scanned and masked for phone numbers, emails, Aadhaar, PAN, IFSC, UPI, HTML/scripts, and personal names; matches enter `held_sensitive`.
   - Unknown/missing roles fail closed to `public_viewer`. Only `reviewer`+ may inspect the moderation queue or triage/verify items (with `redactionConfirmed: true` mandatory for `held_sensitive`); only `editor`+ may execute ingestion batches, resolve conflicts (`resolved_applied`), or export unverified submissions.
   - Conflicting municipal disclosures remain side-by-side until an `editor`+ links an official corrigendum or superseding revision. Every transition appends an entry to `auditTrail[]`.
3. **Update & Re-Verification Cadence**:
   - Active plan approvals, commencement certificates, and renewals are scheduled for re-verification every 60–90 days (`>90` days triggers `stale`).
   - Inspection summaries and stay/revocation notices are ingested upon portal disclosure with SHA-256 deduplication.
   - Unreachable municipal portal files transition cleanly to `unavailable` with prior metadata intact and no inferred dimensions or legality status.

## Public Exports & Accessibility

- **Exports**: Provenance-preserving JSON and formula-safe CSV (`csvSafeCell` neutralizing `=`, `+`, `-`, `@`, `\t`, `\r`) include `sourceReferences` (URLs, versions, checksums, `lastVerifiedDate`) and `outOfScopeNotice` / `publicationPermissionNotice` disclaimers, omitting unverified public submissions by default.
- **Accessibility & Low-Bandwidth Mode**: Single `<h1>`, skip link, keyboard Arrow/Home/End tablist, `44px` minimum touch targets, `<caption>` and `<th scope>` tables with mobile card-stacking (`<=480px`), `prefers-reduced-motion`, theme-token contrast compliance, and **Low-Bandwidth Mode** (plus automatic `navigator.connection.saveData` detection) rendering a concise linear disclosure brief without mutating `localStorage` on initial load.

## Verification Commands

```bash
npx vitest run src/features/municipalBuildingPlanHistoryExplorer/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalBuildingPlanHistoryExplorer src/learn/routes/municipal-building-plan-approval-notice-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalBuildingPlanHistoryExplorer src/learn/routes/municipal-building-plan-approval-notice-explorer.js
npm run build
```
