# Fisheries Harbour Facility Access and Welfare Service Planner (Issue #7493)

**Route:** `/learn/fisheries-harbour-facility-welfare-planner`  
**Registration:** Auto-discovered via `src/learn/routes/fisheries-harbour-facility-welfare-planner.js` (zero edits to `src/App.jsx` or shared files).

## Overview

This module helps coastal fishers, active crew members, women fish vendors/processors, and allied harbour workers plan harbour facility access (berthing, auction hall, ice/cold storage, sanitation, net-mending/slipway, vendor kiosks) alongside welfare linkage (ban-period relief, group accident insurance, insulated-box support, KCC prep, and grievance redressal) through a single traceable 5-stage workflow.

> **Informational Planning Aid Only:** Reference harbour profiles are **illustrative samples with masked codes** (`MH-HDK-***12`, `TN-FHD-***08`, etc.) — never live berthing tokens, cold-storage stock, fee quotes, or binding eligibility decisions. Uncertain rules and unavailable records are explicitly labeled instead of being presented as confirmed facts.

## Distinctness from Existing Fisheries Tools

- `fisheriesLandingCentreDirectory` — landing-centre facility status directory & steward edit history.
- `coastalFisherRegistrationNavigator` — NFDP/ReALCRaft/PMMSY identity registration & seasonal ban guide.
- **This module (`fisheriesHarbourFacilityWelfarePlanner`)** — role-configurable multi-stage harbour access & welfare **planner**, Port Trust/Maritime Board vs Fisheries **split-jurisdiction mapping**, conflict/missing-data review engine, formula-safe CSV/JSON exports, and strictly segregated unverified community observations.

## Module Map (15 Self-Contained Files)

- `src/learn/routes/fisheries-harbour-facility-welfare-planner.js` — auto-discovered Learn route descriptor.
- `src/features/fisheriesHarbourFacilityWelfarePlanner/`
  - `schema.js` — enums, freshness thresholds (`90` days aging / `180` days stale), provenance labels, review states, and draft/source validators.
  - `privacy.js` — allowlisted HTTPS `.gov.in`/`.nic.in` URL validation, emergency `tel:` validation, PII/credential/GPS/full-vessel-ID/labeled-name redaction, control-character scrubbing, and CWE-1236 CSV formula neutralization.
  - `catalog.js` — 4 harbour roles, 5-tier authority matrix, 6 coastal states + explicit `other_ut` unverified fallback, 7 illustrative harbour profiles, 11 facility/welfare items, 11 checklist items, 13 official sources covering all 6 quality states, 5 workflow stages, emergency contacts (`1554`, `112`), 4-step escalation ladder, and glossary.
  - `engine.js` — pure deterministic freshness evaluator, catalogue health auditor, fallback-safe jurisdiction/harbour resolver, conflict/missing-data detector, workflow builder, filters, segregated community-report/correction/note builders, and CSV/JSON exporters.
  - `storage.js` — local-only persistence (`localStorage` with SSR in-memory fallback) using 3 strictly separate keys (`chs:fhfwp:plan-state:v1`, `chs:fhfwp:community-unverified:v1`, `chs:fhfwp:correction-drafts:v1`), corruption recovery, and forced `isOfficialFact: false` pinning on write and read.
  - `translations.js` — English (`en`) and Hindi (`hi`) UI copy.
  - `PlannerPanels.jsx` & `FisheriesHarbourFacilityWelfarePlanner.jsx` — accessible 6-tab responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — scoped `.fhfwp-*` styles with focus-visible rings, responsive breakpoints, `prefers-reduced-motion`, and print stylesheet.
  - `privacyAndSchema.test.js`, `engine.test.js`, `FisheriesHarbourFacilityWelfarePlanner.test.jsx`, `FisheriesHarbourFacilityWelfarePlanner.ssr.test.jsx` — unit, engine, UI/interaction/accessibility, and SSR tests.
- `docs/fisheries-harbour-facility-welfare-planner.md` — this guide.

## Data Separation, Privacy & Known Limitations

- **Strict community report separation:** Citizen observations are stored under a separate key, displayed in a separate amber tab (`Community Reports (Unverified)`), never merged into official catalogue counts, and forcibly pinned to `provenance: 'community_unverified'`, `reviewState: 'unverified_community_report'`, and `isOfficialFact: false` on every write and read.
- **Data minimisation:** No real name, phone, Aadhaar, address, bank account, or vessel ID fields exist. Free-text inputs run local auto-redaction (`[REDACTED-*]`).
- **Safe exports:** CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). JSON exports keep `unverifiedCommunityReports` segregated with `isOfficialFact: false`.
- **Known limitations:** No live API integration with port trusts, maritime boards, ReALCRaft, NFDP, or state fisheries portals. All berth tariffs and live facility capacities are explicitly marked unavailable for offline desk confirmation.

## Manual Verification Instructions

1. Run `npm run dev` and open `/learn/fisheries-harbour-facility-welfare-planner`.
2. **Service Planner tab:** Verify the non-government disclaimer and 5-stage workflow. Switch Coastal State/UT to `Other Coastal State / UT (Unverified Fallback)` and confirm the amber unverified warning banner appears. Switch to `Maharashtra` + role `Women Fish Vendor` + select `Quay Berthing` to verify conflict, jurisdiction-split, unavailable-tariff, and role-mismatch review flags appear.
3. **Facilities & Welfare tab:** Search for a nonexistent keyword to verify the empty state renders with `Reset filters`. Click `Reset filters` to restore items.
4. **Checklist & Print tab:** Tick checklist items, verify progress bar updates, preview CSV and JSON exports, enter a reminder containing `Owner: Test 9876543210` to confirm auto-redaction warning appears, toggle `Compact print layout`, and preview print view.
5. **Sources & Freshness tab:** Confirm all 6 statuses render with text + symbol badges. Submit an invalid URL (`https://example.com`) to verify rejection, then submit an official HTTPS URL (`https://dof.gov.in/...`) to confirm local draft save.
6. **Community Reports (Unverified) tab:** Enter an observation containing a phone number or `Officer: Name`, save it, verify `[REDACTED-*]` markers, then return to `Service Planner` to confirm official catalogue counts remain unchanged (`7 harbours · 11 services`) and separate unverified count shows `1`.
7. **Accessibility, i18n & Reset:** Navigate tabs via `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch Language between `English` and `हिन्दी`, and click `Clear Local Data` to confirm local state resets.
8. **Escalation & Glossary tab:** Confirm `1554` / `112` links use `tel:` and external links use HTTPS `.gov.in`/`.nic.in` hosts with `rel="noopener noreferrer"`.
