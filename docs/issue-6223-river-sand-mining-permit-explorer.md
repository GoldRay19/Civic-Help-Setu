# River Sand Mining Permit Boundary and Transport Pass Disclosure Explorer

Issue: `#6223`  
Route: `/learn/river-sand-mining-permit-explorer`

## Architecture & File Isolation

Registered automatically via `src/learn/routes/river-sand-mining-permit-explorer.js` through `src/learn/LearnRoutes.jsx`, avoiding edits to shared routing or catalogue files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`).

Module layout under `src/features/riverSandMiningPermitExplorer/`:
- `schemas.js` — Schema version (`1.0.0`), status/mineral/notice enums, strict ISO calendar date validation, verbatim area parsing (never auto-converting state-dependent units such as `bigha`, `guntha`, `kanal`), official HTTPS `.gov.in`/`.nic.in` URL validation, jurisdiction checks, and legacy record normalization.
- `privacy.js` — Redaction and blocking guard for personal vehicle registration plates, driver identities, phone numbers, emails, Aadhaar, PAN, high-precision personal GPS coordinates, sensitive enforcement operations (raid schedules, patrol routes, checkpost shifts, informant details, CCTV blind spots), accusatory legal-outcome claims, recursive export key stripping, and formula-safe CSV escaping (CWE-1236).
- `permitEngine.js` — Multi-facet filtering, area-unit consistency evaluation, bounding-box & survey/khasra overlap detection (excluding cancelled/expired permits from active overlaps), changed-boundary diff builder, official notice timeline with superseded markers, stale-verification & unavailable-source detection, human-review flag queue, accessible text boundary descriptions, printable citation generator, and redacted CSV/JSON exporters.
- `catalog.js` — Explicitly illustrative reference catalog covering overlapping leases (`MH-RSM-2026-002` / `MH-RSM-2026-003`), changed boundaries (`MH-RSM-2026-001`), inconsistent area units (`UP-RSM-2026-004`), cancelled permit (`UP-RSM-2026-005`), suspended + missing map (`MH-RSM-2026-006`), expired + stale verification (`MH-RSM-2025-007`), unavailable source + monsoon closure (`UP-RSM-2026-008`), plain-language transport pass glossary, and official-channel complaint preparation checklist.
- `storage.js` — SSR-safe `localStorage` wrapper (`civic_setu_river_sand_mining_explorer_v1`) for local-only unverified citizen observations, complaint checklist progress, and local reviewer notes.
- `RiverSandMiningPermitExplorer.jsx` & `explorer.css` — Responsive, keyboard-accessible, print-friendly React workspace with explicit loading, error/retry, empty, stale-data, and unavailable-source states.

## Data Provenance Schema

Every official permit record (`layer: 'official_record'`) must declare:
- `jurisdiction`, `stateCode`, `district`, and `issuingAuthority`
- `publishedPeriodText` and `publishedAreaText` (preserved **verbatim** as published)
- `publicationDate`, `effectiveStart` / `effectiveEnd` (or `effectiveDate`), and `lastVerifiedDate` (ISO `YYYY-MM-DD`)
- `sourceUrl` (HTTPS `.gov.in` or `.nic.in` domain only; no credentials or unsafe schemes)
- `sourceStatus` (`verified` | `stale` | `unavailable` | `missing`)
- `documents[]` linking original boundary map sheets, lease deeds, and schedules (explicitly marking `missing` or `unavailable` items)
- `notices[]` tracking `original_grant`, `amendment`, `boundary_change`, `renewal`, `suspension`, `monsoon_closure`, `revocation`, `cancellation`, `expiry_notice`, and `corrigendum` with `supersedesNoticeId` / `supersededByNoticeId` audit chains.

## Editorial Review Responsibilities & Maintenance

1. **Source Verification (Before Publishing Updates):**
   - Replace illustrative `.gov.in` placeholder URLs only with verified, live HTTPS links from the relevant state Geology & Mining portal or District Collector disclosure page.
   - Verify `publishedPeriodText` and `publishedAreaText` verbatim against the signed PDF before entering structured dates/units.
   - Never fabricate royalty rupee rates, helpline numbers, email addresses, monsoon closure dates, or legal outcomes.
2. **Human Review Queue Triage:**
   - Resolve `CRITICAL` flags (`MISSING_MAP`, `OVERLAPPING_LEASE`, severe `INCONSISTENT_AREA_UNIT`, `INVALID_PERIOD`) before marking a record `verified`.
   - When a boundary or lease period changes, append a new notice in `notices[]` referencing the previous order via `supersedesNoticeId`; do not overwrite or delete superseded grant notices.
3. **Freshness Cadence:**
   - Records whose `lastVerifiedDate` exceeds `DEFAULT_STALE_AFTER_DAYS` (90 days) are automatically surfaced as `STALE_VERIFICATION`.
   - Re-check official portal availability periodically and mark unreachable PDFs as `unavailable` rather than removing the record.
4. **Privacy & Safety Review:**
   - Audit imported records with `sanitizePublicPermitRecord` before committing catalog updates.
   - Keep citizen observations strictly in the `citizen_observation` layer (`verificationStatus: 'unverified'`); never merge unverified notes into `official_record` status or timelines.

## Verification

```bash
npx vitest run src/features/riverSandMiningPermitExplorer src/learn/LearnRoutes.test.jsx
npx eslint src/features/riverSandMiningPermitExplorer src/learn/routes/river-sand-mining-permit-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/riverSandMiningPermitExplorer src/learn/routes/river-sand-mining-permit-explorer.js
npm run build
```
