# City Bus Depot Vehicle Fitness & Preventive Maintenance Disclosure Portal (#6232)

## Overview
The City Bus Depot Vehicle Fitness and Preventive Maintenance Disclosure Portal (`/bus-depot-fitness`, `/services/bus-depot-fitness`, `/bus-depot-maintenance`) gives passengers and civic reviewers a public, privacy-safe directory of aggregate depot preventive maintenance programmes, vehicle fitness policy links, maintenance-related disruptions, fleet transfer records, and recurring safety/accessibility defect reporting routed to official transport authority grievance channels.

## Architecture & Modules
- **Domain Models (`src/data/busDepotFitnessModels.js`)**: Frozen schemas and status enums (`SOURCE_RECORD_STATUSES`, `SOURCE_FEED_STATES`, `STATUS_HISTORY_ACTIONS`, `DEFECT_CATEGORIES`, `RECURRING_FREQUENCIES`) with explicit provenance fields (`jurisdiction`, `officialSourceUrl`, `publishedAt`, `effectiveDate`, `lastVerifiedAt`, `statusHistory`).
- **Official Policy References & Reference Dataset (`src/data/busDepotFitnessData.js`)**:
  - Statutory fitness references: Motor Vehicles Act 1988 Section 56 / CMVR 1989 Rule 62 (Form 38, Form 38A, ATS framework) via MoRTH (`https://morth.nic.in/`) and Parivahan Sewa (`https://parivahan.gov.in/`).
  - Authority portals and published grievance contacts: DTC Delhi, BMTC Bengaluru, BEST Mumbai, MTC Chennai, and PMPML Pune.
  - Clearly labeled reference fixture entries (`isReferenceFixture: true`) demonstrating depot renaming, fleet transfers, amended/superseded maintenance notices, stale records (>180 days), conflicting notices, unavailable sources, and accessible-fleet availability gating.
- **Core Service (`src/services/busDepotFitnessService.js`)**: Date parsing and 180-day staleness boundary checks, authority/region indexing and filtering (including former/renamed depot names), notice lineage/cycle detection, fleet transfer double-count warnings, accessible-bus availability gating, PII/credential/security vulnerability scanner, jurisdiction-specific grievance routing, defect report validation, printable plain-text summary builder, and explicit feed state resolution.
- **Consent-Gated Storage (`src/services/busDepotFitnessStorage.js`)**: Registered in `STORAGE_INVENTORY_ALLOWLIST` under `chs_bus_depot_fitness_v1` with `consentRequired: true`, `safeStorageWrite`, sanitized JSON export, and full purge on consent withdrawal.
- **Accessible UI (`src/pages/BusDepotFitnessPortal.jsx`, `BusDepotFitnessPortal.css`)**: Responsive mobile-first layout, semantic headings, keyboard-accessible WAI-ARIA tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), glossary modal (`Escape` to close), plain-language toggle, low-bandwidth lite mode, printable contact/complaint summaries (`@media print`, zero `document.write` or `dangerouslySetInnerHTML`), and loading/empty/error/stale/conflicting/unavailable recovery states.

## Data Provenance & Editorial Review Responsibilities
1. **No invented government facts:** Depot schedules, accessible-fleet counts, phone numbers, URLs, and grievance SLAs must never be guessed or fabricated. Missing values remain `null` and are displayed as unavailable.
2. **Traceability:** Every substantive official claim must carry a verified `http(s)` `officialSourceUrl`, `jurisdiction`, `publishedAt`, `effectiveDate`, and `lastVerifiedAt`.
3. **Editorial verification cadence:**
   - Maintainers should re-check authority links, grievance portals, and any live published notices at least every **180 days** (the default staleness threshold).
   - Records older than 180 days automatically surface a visible **Stale** banner; contradictory notices must be flagged `conflicting` rather than resolved silently.
   - When a depot is renamed, keep old names in `formerNames` and append a `renamed` entry to `statusHistory`.
   - When buses transfer between depots, record an aggregate `fleetTransfer` entry referencing both depot IDs so fleet totals are never double-counted.
   - When a maintenance or disruption notice changes, append a new record linked via `supersedesNoticeId` / `supersededByNoticeId` instead of overwriting history.

## Security, Privacy & Separation Guarantees
- Individual citizen defect reports are strictly labeled as **unverified citizen drafts** and are never merged into official fleet-level disclosures.
- Inputs are scanned and blocked for credentials/tokens, personal identifiers (phone, email, Aadhaar, PAN, staff/driver names), exact GPS coordinates, VIN/chassis identifiers, CCTV blind spots, gate/vault codes, and live shift/security vulnerabilities.
- No live depot telemetry is exposed and no complaint is silently transmitted to external authorities.

## Updating Sources (Maintainer Procedure)
1. Confirm the updated circular or portal URL directly on the responsible government/STU website.
2. Update the entry in `src/data/busDepotFitnessData.js` while preserving prior entries in `statusHistory` (or adding a superseding notice).
3. Update `lastVerifiedAt` only after verifying the live official destination.
4. Run:
   - `npx vitest run src/services/busDepotFitnessService.test.js src/pages/BusDepotFitnessPortal.test.jsx`
   - `npm run lint:security`
   - `npm run build`
5. Confirm all stale/conflict/supersession banners render accurately before opening a PR.
