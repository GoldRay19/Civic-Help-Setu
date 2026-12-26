# Drainage Catchment Maintenance Contract & Desilting Measurement Audit (#6231)

## 1. Overview
The `/drainage-catchment-audit` workspace (alias: `/desilting-measurement-audit`) indexes municipal drainage catchments, maintenance packages linked to tenders and work orders, pre- and post-work measurement records, monsoon preparedness notices and timeline extensions, identity-free blocked drain observations, and an append-only audit trail for editorial corrections and source updates.

## 2. Data Provenance & Authoritative Sources
- Every authoritative source record explicitly captures:
  - `jurisdictionId` / `jurisdictionName` and `wardScope`
  - `officialSourceUrl` (must use `https://` on `.gov.in` or `.nic.in`; URL shorteners, non-official hosts, and embedded credentials are rejected by `validateOfficialSourceUrl`)
  - `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (`YYYY-MM-DD`, strictly calendar-validated)
  - `reviewIntervalDays` (default 30 days for active municipal schedules)
  - `sourceStatus` (`current`, `stale`, `conflicting`, `amended`, `superseded`, `unavailable`)
  - `version`, `supersedesId`, and `supersededById` for amendment continuity
- Seeded illustrative package, tender, work-order, and measurement entries carry `dataOrigin: 'illustrative_sample'` and are clearly labeled **Illustrative sample template** in the UI. They demonstrate schema structure only and MUST NOT be presented as live tender awards, certified quantities, or official government status.
- Schematic SVG catchment polygons are non-survey index diagrams paired with plain-language text location descriptions. Exact boundary checks must always use official municipal GIS records.

## 3. Editorial Review Responsibilities & Neutrality Standard
- **Missing documentation is NOT proof of wrongdoing.** Unlinked pre-work surveys, measurement books (MB), disposal/weighbridge slips, completion certificates, stale verification dates, and unit mismatches are surfaced strictly as **editorial review flags**.
- **Measurement unit discipline:** Pre- and post-work units (`cubic_meter`, `metric_tonne`, `linear_meter`, `percent_length`) are checked for consistency. Multi-package catchment rollups strictly separate totals by unit and refuse to silently combine mixed units.
- **Quantity separation:** `plannedQuantity`, `originalPlannedQuantity` (for revised/amended scopes), and `certifiedCompletedQuantity` are displayed independently so estimates are never conflated with certified completion.
- **Amended and superseded records:** Older baseline quantities, superseded monsoon circulars, and previous source versions remain visible with explicit links to their superseding entries.
- **Review cadence:**
  - Pre-monsoon and monsoon active schedules: re-verify every **30 days** (`reviewIntervalDays: 30`).
  - Records older than `reviewIntervalDays` are automatically surfaced with a `stale` warning banner and badge.
  - Broken or unreachable annexures are marked `unavailable` with fallback guidance to the primary municipal portal.

## 4. Privacy & Anonymous Reporting Guarantees
- The blocked-drain reporting workflow deliberately contains **no** reporter name, phone, email, Aadhaar, PAN, or account fields.
- `detectProhibitedReporterPII` blocks submissions containing prohibited identity keys or sensitive patterns (Aadhaar, PAN, Indian mobile numbers, emails, IFSC, 11–18 digit numbers, JWT tokens), and free-text location/summary fields also pass through `minimizeForExternal` and `sanitizePlainText`.
- Duplicate observations are grouped deterministically by normalized drain segment key and ISO observed date (`YYYY-MM-DD`) without exposing reporter identity.
- Device-local storage uses the allowlisted key `chs_drainage_catchment_audit_v1` in `src/services/sensitiveStorageGuardService.js`, gated behind explicit user consent (`consentRequired: true`), with one-click withdrawal and purge.

## 5. Maintainer Procedure: Updating & Verifying Sources
1. Open `src/data/drainageCatchmentAuditData.js`.
2. When updating a source URL, notice, or published package record:
   - Confirm the destination URL uses HTTPS on an official `.gov.in` or `.nic.in` domain.
   - Update `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (`YYYY-MM-DD`).
   - Do **not** overwrite superseded notices or revised baseline quantities in place:
     - For sources/notices: retain the prior record with `sourceStatus: 'superseded'` and `supersededById`, and link the new record via `supersedesId`.
     - For package quantities: retain `originalPlannedQuantity` and append a new version object to `revisionHistory`.
3. Record the change in `INITIAL_AUDIT_LOG_SEED` with `entityType`, `entityId`, `action`, `previousValue`, `newValue`, `reason`, `sourceUrl`, `effectiveDate`, and `recordedAt` so `buildAuditChain` computes the updated hash chain.
4. Run verification before merging:
   ```bash
   npx vitest run src/services/drainageCatchmentAuditService.test.js src/pages/DrainageCatchmentAuditWorkspace.test.jsx
   npm run lint:security
   npm run build
   ```
5. Check UI rendering on narrow mobile viewport (`<= 640px`) and verify keyboard-only navigation across tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`) and schematic catchment controls (`Enter`/`Space`).

## 6. Known Limitations
- This workspace ships as a client-side public information and preparation module backed by bundled/injectable snapshots rather than a live municipal scraper.
- Live municipal tender/MB attachments require maintainer verification or an authenticated backend ingestion feed following the schema above.
