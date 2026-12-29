# Public State Disaster Compensation Rule Version & Appeal Route Comparison Engine (`#5625`)

- **Issue:** `#5625` — `[NSOC26][level3][feature] Public State Disaster Compensation Rule Version and Appeal Route Comparison Engine`
- **Route:** `/learn/state-disaster-compensation-rule-engine` (auto-discovered via [`src/learn/routes/state-disaster-compensation-rule-engine.js`](../src/learn/routes/state-disaster-compensation-rule-engine.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`)
- **Feature Module:** [`src/features/stateDisasterCompensationRuleEngine/`](../src/features/stateDisasterCompensationRuleEngine/)
- **Schema Version:** `1.0.0` (supports forward migration from legacy `0.9.0` without inventing missing URLs or dates)

## Problem & Out-of-Scope Boundaries

Disaster compensation orders, covered loss categories, evidence checklists, forms, and appeal pathways vary across event types and jurisdictions, while amendments and corrigenda make historical vs. current rules difficult to compare.

**Explicit out-of-scope guarantees:**
- **No entitlement determination** — the engine does **not** decide an individual's eligibility, entitlement, or payout amount.
- **No legal rulings or compliance certification** — conflicting official orders and legal overlaps (e.g., SDRF vs. PMFBY, hospitalization relief vs. Ayushman Bharat) are displayed side-by-side without adjudicating precedence.
- **No automatic application submission** — users must verify live orders and submit any official request or appeal directly through the cited official authority.
- **Privacy-by-design** — no applicant names, Aadhaar, PAN, phone numbers, email addresses, bank account numbers, IFSC codes, UPI handles, ration/claim IDs, or medical records are collected, persisted, or exported.
- **Illustrative normalized reference catalog** — uses real public `.gov.in` and `.nic.in` portals (`ndmindia.mha.gov.in`, `pgportal.gov.in`, `pmfby.gov.in`, `revenue.odisha.gov.in`, `rahat.up.nic.in`, `asdma.assam.gov.in`, `sdma.kerala.gov.in`) to demonstrate the `v1.0.0` data model; confirm live orders and filing deadlines on the official portal.

## Data Model (`schemas.js`, `v1.0.0`)

| Entity Type | Key Fields |
| --- | --- |
| `authority` | `id`, `name`, `shortName`, `jurisdictionLevel`, `coveredJurisdictionIds[]`, `officialPortalUrl`, `provenance` |
| `jurisdiction` | `id`, `code`, `name`, `level` (`central`, `state`, `district`, `local`), `parentJurisdictionId`, `stateCode`, `districtName`, `provenance` |
| `programme` | `id`, `code`, `name`, `kind` (`programme` or `facility`), `authorityId`, `jurisdictionId`, `description`, `provenance` |
| `effective_period` | `id`, `label`, `periodKind` (`open_ended`, `fixed_window`, `transitional_grace`, `retrospective_amendment`), `effectiveFrom`, `effectiveTo`, `graceEndDate`, `provenance` |
| `document` | `id`, `logicalSeriesId`, `documentType`, `title`, `referenceNumber`, `authorityId`, `jurisdictionId`, `programmeId`, `effectivePeriodId`, `summary`, `provenance` |
| `status` | `id`, `logicalSeriesId`, `subjectId`, `operationalState` (`in_force`, `superseded`, `amendment_pending`, `suspended`, `withdrawn`, `unverified`), `supportingDocumentIds[]`, `authorityId`, `jurisdictionId`, `programmeId`, `effectivePeriodId`, `provenance` |
| `appeal_route` | `id`, `logicalSeriesId`, `title`, `tiers[]` (`tier`, `deskTitle`, `filingWindow`, `filingMode`, `requiredEnclosures[]`, `escalationTrigger`), `supportingDocumentIds[]`, `authorityId`, `jurisdictionId`, `programmeId`, `effectivePeriodId`, `provenance` |
| `rule_version` | `id`, `logicalSeriesId`, `ruleCode`, `title`, `eventTypes[]`, `coveredLossCategories[]`, `evidenceRequirements[]`, `formReferences[]`, `normSummary`, `overlapFlags[]`, `documentIds[]`, `appealRouteId`, `statusId`, `archivedHistory[]`, `provenance` |

Every official record stores a `provenance` block: `sourceName`, `sourceUrl`, `referenceNumber`, `publishedAt`, `retrievedAt`, `lastVerifiedDate`, `documentVersion` (semver), `checksum` (`sha256:...`) or `checksumUnavailableReason`, `contentHash`, `previousContentHash`, `retrievalStatus`, `supersedesRecordId`, and `supersededBy`.

## Layer Separation

1. **`official` (`Authority-Published Record`)** — normalized orders, documents, programmes/facilities, statuses, effective periods, and appeal routes linked to HTTPS `.gov.in` or `.nic.in` sources.
2. **`derived` (`isOfficialFact: false`, `doesNotDetermineEntitlement: true`)** — version diffs, jurisdiction fallback indicators, verification age, and source-health states. Derived summary prose is **withheld** on `conflicting`, `unavailable`, or `missing_provenance` records.
3. **`user_observation` (`verifiedOfficial: false`)** — de-identified observations stored solely in browser `localStorage` overlay (`civicbridge_state_disaster_compensation_rule_engine_v1`). Never mutates authority-published records and is excluded from exports by default.

## Ingestion, Validation, Deduplication & Source Health (`ingestion.js`)

- **Validation**: rejects missing/invalid semver, impossible calendar dates (`2026-02-30`, non-leap `2025-02-29`), timestamp inversions (`retrievedAt < publishedAt`), non-HTTPS or non-`.gov.in`/`.nic.in` URLs, broken foreign keys, jurisdiction boundary mismatches, and forbidden personal/out-of-scope keys or sensitive text patterns.
- **Deduplication & Immutable Versioning**:
  - Identical semver + identical SHA-256 `contentHash` → skipped (`duplicate_identical_hash`).
  - Natural-key collision across different `logicalSeriesId` → rejected (`natural_key_collision`).
  - Identical semver + altered payload → rejected (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → moves previous snapshot into `archivedHistory[]` (`retrievalStatus: 'archived'`, `supersededBy`), records `previousContentHash`, and computes structured field diffs (`diffRuleVersions`).
- **Source-Health Priority**:
  1. `missing_provenance` — missing official HTTPS URL, semver, `lastVerifiedDate`, checksum/reason, or cited `documentIds`.
  2. `conflicting` — multiple active official `rule_version` records disagree for the same jurisdiction, programme, event type, and loss category (both preserved side-by-side).
  3. `unavailable` — upstream endpoint marked `unavailable` or `withdrawn` (checksum withheld with explicit reason).
  4. `stale` — verified more than `90` days ago.
  5. `review_due_soon` — verified `61–90` days ago or negative clock skew.
  6. `healthy` — verified within `0–60` days.

## Editorial Update Process & Privacy Safeguards (`privacy.js`, `ruleEngine.js`)

1. **Roles (RBAC)**:
   - `public_viewer`: read rules/timelines, compare versions/appeals, submit de-identified observations, export evidence bundles.
   - `editorial_reviewer`: triage review queue items, hold sensitive items, flag conflicts, escalate legal ambiguities, mark `verified_for_update`, view audit trail.
   - `registry_editor`: run validated ingestion batches and apply `resolved_applied` closures.
2. **Human Editorial Triggers**:
   - `conflict` — competing active orders (e.g., Puri District 7-day note vs. state 15-day addendum) remain in `conflict_unresolved` side-by-side until superseded by an official order.
   - `sensitive_content` — observation intake auto-redacts Aadhaar, PAN, IFSC, bank accounts, UPI, emails, phone numbers, passports, claim/medical IDs, and labeled names, moving the item to `held_sensitive`.
   - `legal_ambiguity` — overlaps such as SDRF crop input subsidy vs. PMFBY or hospitalization relief vs. Ayushman Bharat escalate to `escalated_legal_ambiguity` for human legal-editorial review.
   - `stale_or_broken_source` — >90-day records and HTTP 503 annexes queue for manual re-verification.
3. **Audit Trail & Exports**:
   - Every transition appends a PII-scrubbed entry to `auditTrail[]`.
   - JSON and CSV exports include citations, timestamps, checksums (or unavailable reasons), health states, retention policy, and `OUT_OF_SCOPE_NOTICE`. CSV cells neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Verification Commands

```bash
npx vitest run src/features/stateDisasterCompensationRuleEngine/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateDisasterCompensationRuleEngine/ src/learn/routes/state-disaster-compensation-rule-engine.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateDisasterCompensationRuleEngine/ src/learn/routes/state-disaster-compensation-rule-engine.js
npm run contracts:check
npm run build
```
