# Public Government Hostel Maintenance, Occupancy & Essential Service Disclosure Dashboard (`#5618`)

- **Issue:** `#5618` — `[NSOC26][level3][feature] Public Government Hostel Maintenance, Occupancy and Essential Service Disclosure Dashboard`
- **Route:** `/learn/government-hostel-maintenance-occupancy-disclosure` (auto-discovered via [`src/learn/routes/government-hostel-maintenance-occupancy-disclosure.js`](../src/learn/routes/government-hostel-maintenance-occupancy-disclosure.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `package.json`, or `api/[...path].js`)
- **Feature Module:** [`src/features/hostelMaintenanceDisclosureDashboard/`](../src/features/hostelMaintenanceDisclosureDashboard/)
- **Schema Version:** `1.0.0` (forward migration supported from `0.9.0`)

## Scope & Out-of-Scope Guarantees

This dashboard connects authority notices, maintenance schedules, inspection summaries, published occupancy rules, essential service disclosures, and institutional grievance desks for government hostels.

**Strictly out of scope:**
- **Does not decide legal rights** or hostel admission entitlements.
- **Does not certify regulatory compliance**, structural safety, or service accreditation.
- **Does not submit official applications** or grievances automatically to any government portal.
- **Does not present occupancy/capacity as live** unless an official authority explicitly publishes a verified, current HTTPS `.gov.in` / `.nic.in` live feed.

> **Illustrative Catalog Notice:** The bundled dataset (`dataset.js`) contains illustrative disclosure records referencing official Indian government portal domains (`.gov.in` / `.nic.in`) for offline demonstration and verification. No live government API integration is claimed, and `liveCapacityFeedsCount` is `0` by default.

## Data Model (`v1.0.0`)

All five reusable core entities live in [`schemas.js`](../src/features/hostelMaintenanceDisclosureDashboard/schemas.js):

| Entity Type | Purpose | Key Fields |
| --- | --- | --- |
| `jurisdiction` | Geographic & administrative boundary scoping | `id`, `label`, `level` (`central`, `state`, `district`, `local_body`), `stateCode`, `district`, `localBodyOrBlock`, `coveredStateCodes[]`, `coveredDistricts[]` |
| `authority` | Publishing ministry or state department | `id`, `name`, `authorityKind`, `jurisdictionId`, `officialPortalUrl`, `provenance` |
| `facility` | Hostel facility or programme entry | `id`, `facilityCode`, `name`, `programmeName`, `facilityCategory`, `jurisdictionId`, `authorityId`, `grievanceContacts[]` (`isInstitutionalDesk: true`), `provenance` |
| `document` | Versioned circular, policy, schedule, inspection, or corrigendum | `id`, `logicalSeriesId`, `documentType`, `title`, `summary`, `authorityId`, `jurisdictionId`, `facilityId`, `effectivePeriod`, `archivedHistory[]`, `supersedesRecordId`, `provenance` |
| `status` | Traceable occupancy rule, maintenance, inspection, or essential service state | `id`, `logicalSeriesId`, `category`, `facilityId`, `authorityId`, `jurisdictionId`, `statusValue`, `serviceKey`, `publicationMode`, `sanctionedCapacity`, `authorityPublishesLiveCapacity`, `liveFeedUrl`, `supportingDocumentIds[]`, `conflictWithIds[]`, `effectivePeriod`, `provenance` |

Every authority-published entity tracks `provenance`:
- `sourceName`, `sourceUrl` (strictly `https:` ending in `.gov.in` or `.nic.in`, no embedded credentials)
- `referenceNumber`
- `documentVersion` (semver `X.Y.Z`)
- `publishedAt`, `retrievedAt` (ISO timestamps; `retrievedAt >= publishedAt`)
- `lastVerifiedDate` (`YYYY-MM-DD` review date; `lastVerifiedDate >= publishedAt`)
- `retrievalStatus` (`verified`, `archived`, `unavailable`, `withdrawn`, `not_published`, `missing_provenance`)
- `contentHash` (`sha256:<64-hex>` computed via pure-JS FIPS 180-4 SHA-256 in [`hash.js`](../src/features/hostelMaintenanceDisclosureDashboard/hash.js)) and `previousContentHash`

## Three-Layer Data Separation

1. **`official` (`Authority-Published Record`)** — Linked to `.gov.in` / `.nic.in` sources with versions, effective periods, retrieval timestamps, and review dates.
2. **`derived` (`Derived Indicator`, `isOfficialFact: false`)** — Computed freshness age, traceability percentage, and section completeness. Completeness advisories are withheld whenever a facility has `conflicting`, `unavailable`, or `missing_provenance` disclosures.
3. **`user_observation` (`User-Submitted Observation`, `verifiedOfficial: false`)** — Pre-redacted civic observations stored strictly in the browser local overlay (`civicbridge_hostel_maintenance_disclosure_v1`). Observations never overwrite authority records and are excluded from evidence bundle exports unless explicitly opted in.

## Source Ingestion, Deduplication & Health States

Implemented in [`ingestion.js`](../src/features/hostelMaintenanceDisclosureDashboard/ingestion.js):

- **Validation**: Schema fields, calendar dates (rejecting invalid dates such as `2026-02-30`), timestamp ordering, HTTPS `.gov.in` / `.nic.in` URL guard, foreign-key linkage, facility/record jurisdiction matching, and PII rejection on authority payloads (allowing only `isInstitutionalDesk: true` role emails on `.gov.in`/`.nic.in` and institutional helplines).
- **Deduplication & Immutable Versioning** (keyed by `(entityType, logicalSeriesId)`):
  - Same semver + identical SHA-256 `contentHash` → skipped (`duplicate_identical_hash`).
  - Same semver + altered payload → rejected (`immutable_version_collision`).
  - Lower semver → rejected (`version_regression`).
  - Higher semver → snapshots prior record into `archivedHistory[]` (`retrievalStatus: 'archived'`, `supersededBy` set) and activates new version with `previousContentHash`.
  - Overlapping active statuses from separate official series with disagreeing values → preserved side-by-side (`conflict_detected`).
- **Explicit Source-Health Precedence**:
  1. `missing_provenance` — missing official URL, review date, semver, or broken linkage.
  2. `conflicting` — active authority notices disagree; both stay visible without picking a winner.
  3. `unavailable` — source retrieval failed, withdrawn, or not yet published.
  4. `stale` — `lastVerifiedDate` > `90` days old OR `effectiveTo` passed without renewal.
  5. `review_due_soon` — `61–90` days old or future-date clock skew.
  6. `published` — verified within `60` days.

## Capacity Live-Feed Guardrail

`formatCapacityDisplay()` in `schemas.js` enforces that capacity is labeled `Authority Live Feed` (`isLive: true`) **only when all four conditions hold**:
1. `publicationMode === 'live_authority_feed'`
2. `authorityPublishesLiveCapacity === true`
3. `isOfficialGovUrl(liveFeedUrl) === true`
4. `recordState === 'published'` (current, unconflicted, available)

Otherwise the UI explicitly displays `Not Live · Policy Rule`, `Not Live · Snapshot`, `Not Live · Conflict`, `Not Live · Feed Unverified`, or `Not Live`.

## Editorial Update Process & Privacy-by-Design

Implemented in [`privacy.js`](../src/features/hostelMaintenanceDisclosureDashboard/privacy.js):

1. **Zero Unnecessary Personal Data**: No resident names, Aadhaar, PAN, personal mobile numbers, personal emails, roll numbers, or individual room numbers are stored or published. Incoming user observations run through automatic pattern redaction before queuing.
2. **Human Editorial Review Queue**:
   - Trigger categories: `conflict`, `sensitive_content`, `legal_ambiguity`, `stale_verification`, `source_update`.
   - Roles: `public_viewer` (read + submit observation only), `editorial_reviewer` (triage, hold, escalate, verify, dismiss), `registry_editor` (verify & mark `resolved_applied`).
   - Every transition enforces valid state-machine edges, role permission, and a human rationale note (`>= 10` characters), appending an immutable entry to `auditTrail[]`.
   - Sensitive/PII observations automatically enter `held_sensitive`; legal-rights/entitlement queries automatically enter `escalated_legal`; conflicting notices remain `conflict_unresolved` until an official superseding circular is ingested.
3. **Exportable Evidence Bundles**:
   - **JSON bundle**: includes `schemaVersion`, `referenceDate`, `jurisdictionScope`, linked official records & checksums, optional separated redacted user observations, `editorialAuditSummary`, `outOfScopeDisclaimer`, and SHA-256 `bundleChecksum`.
   - **CSV bundle**: neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) with a leading `'` and preserves source provenance and disclaimers on every row.

## Verification Commands

```bash
npx vitest run src/features/hostelMaintenanceDisclosureDashboard/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/hostelMaintenanceDisclosureDashboard/ src/learn/routes/government-hostel-maintenance-occupancy-disclosure.js
npm run lint:security
npm run contracts:check
npm run build
```
