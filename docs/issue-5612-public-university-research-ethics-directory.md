# Public University Research Ethics Committee Process & Approval Status Information Directory (`#5612`)

- **Issue:** `#5612` — `[NSOC26][level3][feature] Public University Research Ethics Committee Process and Approval Status Information Directory`
- **Route:** `/learn/public-university-ethics-directory` (auto-discovered via [`src/learn/routes/public-university-ethics-directory.js`](../src/learn/routes/public-university-ethics-directory.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/publicUniversityEthicsDirectory/`](../src/features/publicUniversityEthicsDirectory/)
- **Schema Version:** `1.0.0` (supports forward migration from legacy `0.9.0` without inventing missing dates or URLs)

## Problem & Out-of-Scope Boundaries

Researchers and study participants often cannot tell which university ethics committee (IEC, IRB, IBSC, IAEC, or Research Integrity Board) reviews a given category of study, what published submission SOPs and meeting schedules exist, whether a committee's institutional or DHR-NECRBHR registration is active or under renewal, or which official secretariat desk answers procedural inquiries.

**Explicit out-of-scope guarantees:**
- **No research approval or ethics clearance** — Civic Help Setu does **not** approve studies, issue ethics clearance certificates, or certify committees.
- **Zero participant or confidential protocol data** — no participant names, clinical IDs (UHID/MRN/ABHA), signed consent forms, unpublished study protocols, or adverse event case narratives are collected, stored, or exported.
- **No payment processing or legal determinations** — conflicting or stale committee statuses are displayed neutrally side-by-side without adjudicating compliance or legal validity.
- **Illustrative reference catalog** — records model the normalized `v1.0.0` schema using public `.ac.in` and `.gov.in` domains; always confirm live cutoffs and submission requirements directly on the official university or DHR-NECRBHR (`naitik.gov.in`) portal.

## Normalized Data Models (`schemas.js`, `v1.0.0`)

| Entity Type | Key Fields |
| --- | --- |
| `authority` | `id`, `name`, `shortName`, `authorityKind`, `registrationBody`, `registrationCode`, `stateCode`, `district`, `coveredCampuses[]`, `jurisdictionScope`, `officialPortalUrl`, `provenance` |
| `location` | `id`, `campusCode`, `institutionName`, `campusOrUnitName`, `campusType`, `stateCode`, `district`, `cityOrTown`, `jurisdictionKey`, `authorityId`, `provenance` |
| `committee` | `id`, `logicalSeriesId`, `committeeCode`, `committeeName`, `committeeType`, `authorityId`, `locationId`, `effectivePeriodId`, `registrationReference`, `reviewScopes[]`, `submissionWindowSummary`, `publicProcessContact` (`deskTitle`, `deskEmail`, `officeHours`, `officeLocation`, `inquiryPortalUrl`), `archivedHistory[]`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `documentType` (`submission_sop`, `meeting_notice`, `submission_checklist`, `consent_template_guidance`, `fee_waiver_circular`, `constitution_roster_notice`, `corrigendum`), `title`, `referenceNumber`, `authorityId`, `locationId`, `committeeId`, `effectivePeriodId`, `meetingDate`, `submissionCutoffDate`, `archivedHistory[]`, `provenance` |
| `status` | `id`, `logicalSeriesId`, `committeeId`, `authorityId`, `locationId`, `effectivePeriodId`, `processState` (`accepting_submissions`, `scheduled_review_cycle`, `reconstitution_or_paused`, `unverified`), `recognitionStatus` (`active_registered`, `provisional_recognized`, `renewal_pending`, `lapsed_or_suspended`, `unverified`), `supportingDocumentIds[]`, `archivedHistory[]`, `provenance` |
| `effective_period` | `id`, `label`, `periodKind`, `effectiveFrom`, `effectiveTo`, `provenance` |

Every official entity carries `provenance`: `sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion`, `checksum` (`sha256:...`) or `checksumUnavailableReason` (when source endpoints are unreachable), `contentHash`, `previousContentHash`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Layer Separation (`official`, `derived`, `public_submission`)

1. **`official`**: Committee profiles, published SOPs, meeting notices, registration disclosures, and institutional process desks anchored to HTTPS `.ac.in`, `.edu.in`, `.res.in`, `.gov.in`, or `.nic.in` portals.
2. **`derived` (`isOfficialFact: false`, `doesNotApproveResearch: true`)**: Computed verification age (`daysSinceLastVerification`), cutoff countdown (`daysUntilSubmissionCutoff`), evidence completeness flags, and routing advisories — **withheld** whenever active official disclosures conflict (`withheld_conflict`), a source is unavailable (`withheld_unavailable`), or provenance is missing (`withheld_missing_provenance`).
3. **`public_submission` (`verifiedOfficial: false`)**: Local procedural notes or broken-link tips stored exclusively in browser overlay storage (`civicbridge_public_university_ethics_directory_v1`) and scrubbed on intake.

## Ingestion Validation, Deduplication & Source-Health Checks

- **Date & Linkage Validation (`schemas.js`, `ingestion.js`)**: Validates real calendar dates (rejects `2026-02-30`, non-leap `2025-02-29`), timestamp ordering (`retrievedAt >= publishedAt`, `lastVerifiedDate >= publishedAt`, `effectiveTo >= effectiveFrom`), foreign-key existence (`location -> authority`, `committee -> location/authority/effectivePeriod`, `document -> committee/location/authority/effectivePeriod`, `status -> committee/location/authority/effectivePeriod/supportingDocumentIds`), and state/campus boundary alignment (`checkInstitutionBoundary`).
- **Deduplication & Immutable Archival**:
  - Identical semver + identical SHA-256 `contentHash` → skipped (`duplicate_identical_hash`).
  - Natural-key collision (`authorityId + committeeCode` or `authorityId + referenceNumber` with mismatched `logicalSeriesId`) → rejected.
  - Identical semver + altered payload → rejected (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → moves prior snapshot into `archivedHistory[]` (`retrievalStatus: 'archived'`, closed `effectiveTo`, `supersededBy`) and links `previousContentHash` + field diffs (`diffRecordVersions`).
- **Source-Health Priority**:
  1. `missing_provenance` — missing official HTTPS URL, `lastVerifiedDate`, semver, or broken linkage.
  2. `conflicting` — multiple active official status records for the same committee disagree (preserved side-by-side).
  3. `unavailable` — upstream endpoint returned `unavailable` or `withdrawn` (checksum withheld with explanation).
  4. `stale` — `lastVerifiedDate` > `90` days old.
  5. `review_due_soon` — `61–90` days old or negative clock skew.
  6. `healthy` — verified within `60` days.

## Retention, Correction & Update Workflows

1. **Retention Workflow**:
   - **Official committee, document, status, and effective-period snapshots**: Retained permanently alongside `archivedHistory[]` and SHA-256 checksums for longitudinal academic and regulatory traceability.
   - **Derived indicators**: Ephemeral read-time views only (`isOfficialFact: false`), never persisted as official rulings.
   - **Public submissions**: Scrubbed of participant/protocol/personal identifiers at intake, excluded from default CSV/JSON exports, and retained locally up to `180` days pending institutional verification.
   - **Participant & confidential protocol payloads**: **Zero retention** — rejected at ingestion, auto-redacted on submission intake (`held_sensitive`), and stripped recursively from exports.
2. **Correction Workflow**:
   - Researchers or participants submit broken-link notices or procedural corrections via the **Moderation & Public Submissions** tab. Any personal or protocol pattern triggers automatic redaction and `held_sensitive`.
   - `Editorial Moderator / Reviewer` triages items against an official `.ac.in` / `.gov.in` notice (`under_review` → `verified_for_update`), and `Directory Registry Editor` publishes a higher-semver update (`resolved_applied`), archiving the prior version in `archivedHistory[]`.
   - Contradictory disclosures (such as university circular vs. DHR-NECRBHR registry mismatches) remain side-by-side under `conflict_unresolved` until superseded by an official corrigendum.
   - Every transition appends an immutable, PII-scrubbed entry to `auditTrail[]`.
3. **Update Workflow**:
   - Scheduled source-health scans flag records at `>60` days (`review_due_soon`) and queue `>90` day records (`stale`) or upstream outages (`unavailable`) for verification without guessing missing dates or statuses.
4. **Public Exports**:
   - Both CSV (with formula-injection neutralization for `=`, `+`, `-`, `@`, `\t`, `\r`) and JSON exports preserve `sourceName`, `sourceUrl`, `referenceNumber`, `documentVersion`, `checksum` / `checksumUnavailableReason`, `retrievedAt`, `lastVerifiedDate`, `retentionPolicy`, and `disclaimer` (`OUT_OF_SCOPE_NOTICE`).

## Verification Commands

```bash
npx vitest run src/features/publicUniversityEthicsDirectory/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicUniversityEthicsDirectory/ src/learn/routes/public-university-ethics-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicUniversityEthicsDirectory/ src/learn/routes/public-university-ethics-directory.js
npm run contracts:check
npm run build
```
