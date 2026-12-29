# Public Water Supply Interruption Notice and Tanker Deployment Accountability Map (`#6444`)

- **Issue:** `#6444` — `[NSOC26][level3][feature] Public Water Supply Interruption Notice and Tanker Deployment Accountability Map`
- **Route:** `/learn/public-water-supply-interruption-tanker-map` (auto-discovered via [`src/learn/routes/public-water-supply-interruption-tanker-map.js`](../src/learn/routes/public-water-supply-interruption-tanker-map.js); zero edits to existing files)
- **Feature Module:** [`src/features/publicWaterSupplyTankerMap/`](../src/features/publicWaterSupplyTankerMap/)
- **Schema Version:** `1.0.0`
- **Reference Verification Date:** `2026-12-29`

## Overview & Scope

Provides a responsive, accessible, plain-language ward-level accountability dashboard covering:

1. **Scheduled interruptions** — planned maintenance shutdown notices with revision links (`supersedesId` / `supersededBy`) and effective windows.
2. **Emergency supply notices** — unplanned breakdowns and quality alerts, with side-by-side display when active official notices conflict.
3. **Tanker deployment updates** — published dispatch/refill windows only (never live GPS coordinates, driver phones, or speculative arrival ETAs).
4. **Restoration advisories** — post-repair flushing and staggered tail-end recovery advisories, with automatic read-time expiry flagging past `effectiveTo`.
5. **Interactive Map / List accountability toggle** — offline-friendly schematic ward grid (zero external map tile requests) paired 1:1 with an accessible table view.
6. **Multi-state, district, department & service variations** — supports Delhi (DJB), Karnataka (BWSSB), Maharashtra (BMC / Pune illustrative), Tamil Nadu (CMWSSB), Telangana (HMWSSB), Uttar Pradesh (LMC / Jal Nigam illustrative), Gujarat (Ahmedabad illustrative), plus an explicit `other_state_ut` national fallback with custom district/ward entry.
7. **Privacy-conscious citizen observations & exports** — local-only unverified observations with automatic PII scrubbing, masked complaint references (`[MASKED_REF:***XXXX]`), non-reversible duplicate fingerprinting, `< 5` small-count ward privacy suppression, opt-in browser storage (`chs_public_water_supply_tanker_map_v1`), formula-safe CSV export, JSON export, and printable summary.

## Explicit Non-Claims & Safeguards

- **No government submission:** Does NOT submit applications, book tankers, file official complaints, or sync live ticket status.
- **No legal/technical verification:** Does NOT verify eligibility for free or subsidized tanker quotas, fee exemptions, or drinking-water potability.
- **No live telemetry:** Forbidden keys (`liveGps`, `liveTankerLocation`, `liveEtaMinutes`, `driverPersonalPhone`, etc.) are rejected by validation and stripped recursively before storage or export.
- **Missing ≠ normal or safe:** Absence of a notice never implies piped water supply is normal or safe to drink.
- **Clear layer separation:**
  - `official` — solid blue cards with dated HTTPS `.gov.in` / `.nic.in` sources, notice reference numbers, and timezone-aware ISO timestamps.
  - `citizen_report` (`verifiedOfficial: false`) — dashed amber cards, explicitly marked `UNVERIFIED CITIZEN REPORT`, stored locally only, and privacy-suppressed when aggregated ward counts are `< 5`.
  - `derived` (`isOfficialFact: false`) — read-time summaries and freshness labels.

## Source Freshness, Edge-Case & Conflict Handling

Sources are evaluated strictly against `referenceDate` (`2026-12-29`) in fail-safe priority order:

1. `missing_date` — missing or invalid `lastVerifiedDate` (e.g., `src-edge-missing-date`, synthetic edge case).
2. `unavailable` — upstream endpoint unavailable or URL fails HTTPS `.gov.in` / `.nic.in` validation (clickable link suppressed, e.g., `src-edge-unavailable`, synthetic edge case).
3. `conflicting` — multiple active official notices disagree on restoration timing (`NTC-DL-W79-001` vs `NTC-DL-W79-002`, held side-by-side without guessing a winner).
4. `stale` — `lastVerifiedDate` older than `90` days (`src-djb-booking`, `src-hmwssb-booking`, `src-up-lmc-tankers`).
5. `incomplete` — static ward-level circular/timetable not attached (`src-bwssb-charter`, `src-bmc-charter`).
6. `review_due_soon` — `61–90` days old or future clock skew.
7. `verified` — verified within `60` days against an official HTTPS `.gov.in` / `.nic.in` URL.

## Privacy & Sample Data Guarantee

- Contains **zero real personal information**. All sample notices (`[Illustrative]`), complaint references (`[MASKED_REF:***4101]`), synthetic edge cases (`dataKind: 'synthetic_edge_case'`), and citizen reports (`CIT-DEMO-*`) are illustrative, non-PII fixtures.
- File/photo uploads are disabled to prevent leaking EXIF location metadata.
- Automatic scrubbing redacts Aadhaar, PAN, email, mobile numbers, OTP/PIN/passwords, UPI/IFSC identifiers, consumer IDs (`K-No`/`RR-No`/`CAN`/`CCN`), and flat/house/door numbers.
- Persistence in `localStorage` is **off by default** (explicit opt-in checkbox with immediate **Clear All Saved Data** purge).

## Files Added (14 New Files, 0 Existing Files Modified)

- `src/learn/routes/public-water-supply-interruption-tanker-map.js`
- `src/features/publicWaterSupplyTankerMap/schema.js`
- `src/features/publicWaterSupplyTankerMap/privacy.js`
- `src/features/publicWaterSupplyTankerMap/catalog.js`
- `src/features/publicWaterSupplyTankerMap/engine.js`
- `src/features/publicWaterSupplyTankerMap/storage.js`
- `src/features/publicWaterSupplyTankerMap/MapPanels.jsx`
- `src/features/publicWaterSupplyTankerMap/WaterSupplyTankerMap.jsx`
- `src/features/publicWaterSupplyTankerMap/workspace.css`
- `src/features/publicWaterSupplyTankerMap/schemaAndPrivacy.test.js`
- `src/features/publicWaterSupplyTankerMap/engine.test.js`
- `src/features/publicWaterSupplyTankerMap/WaterSupplyTankerMap.test.jsx`
- `src/features/publicWaterSupplyTankerMap/WaterSupplyTankerMap.ssr.test.jsx`
- `docs/issue-6444-public-water-supply-interruption-tanker-map.md`

## Official Sources Referenced (HTTPS `.gov.in` / `.nic.in` Only)

- **Central / National:** `https://jalshakti-ddws.gov.in/`, `https://jaljeevanmission.gov.in/`, `https://mohua.gov.in/`, `https://igod.gov.in/districts`, `https://services.india.gov.in/`, `https://pgportal.gov.in/`, `https://rtionline.gov.in/`
- **Delhi:** `https://delhijalboard.delhi.gov.in/water-supply-citizen-charter`, `https://delhijalboard.delhi.gov.in/water-tanker-booking`, `https://delhijalboard.delhi.gov.in/grievance`, `https://pgms.delhi.gov.in`
- **Karnataka:** `https://bwssb.karnataka.gov.in/citizen-charter`, `https://bwssb.karnataka.gov.in/water-tanker-booking`, `https://ipgrs.karnataka.gov.in/`, `https://janaspandana.karnataka.gov.in`
- **Maharashtra:** `https://portal.mcgm.gov.in/citizen-charter`, `https://portal.mcgm.gov.in/complaints`, `https://pmc.gov.in/`, `https://aaplesarkar.mahaonline.gov.in`
- **Tamil Nadu:** `https://cmwssb.tn.gov.in/citizen-charter`, `https://cmwssb.tn.gov.in/dial-for-water`, `https://cmwssb.tn.gov.in/grievance`
- **Telangana:** `https://hyderabadwater.gov.in/citizen-charter`, `https://hyderabadwater.gov.in/tanker-booking`, `https://prajavani.telangana.gov.in`
- **Uttar Pradesh:** `https://lmc.up.nic.in/water-tankers`, `https://lucknow.nic.in/disaster-management/`
- **Gujarat:** `https://ahmedabadcity.gov.in/`

## Verification Commands

```bash
npx vitest run src/features/publicWaterSupplyTankerMap src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicWaterSupplyTankerMap src/learn/routes/public-water-supply-interruption-tanker-map.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicWaterSupplyTankerMap src/learn/routes/public-water-supply-interruption-tanker-map.js
npm run contracts:check
npm run services:validate
npm run build
```
