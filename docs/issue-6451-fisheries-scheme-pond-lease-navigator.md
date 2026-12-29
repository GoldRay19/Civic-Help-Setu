# Fisheries Beneficiary Scheme Application and Pond Lease Notice Navigator (`#6451`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/fisheries-scheme-pond-lease-navigator`
  - Registry file: [`src/learn/routes/fisheries-scheme-pond-lease-navigator.js`](../src/learn/routes/fisheries-scheme-pond-lease-navigator.js) (auto-discovered by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`).
- **Feature directory:** [`src/features/fisheriesSchemeLeaseNavigator/`](../src/features/fisheriesSchemeLeaseNavigator/)
  - `schema.js` — Strict enums (`SCHEME_CATEGORIES`, `BENEFICIARY_TYPES`, `WATERBODY_TYPES`, `LOCALITY_TIERS`, `DEPARTMENT_TRACKS`, `SERVICE_VARIATIONS`, `LEASE_NOTICE_STATUSES`, `APPLICATION_STAGES`, `SOURCE_DATA_STATUSES`, `CASE_RECORD_STATUSES`), strict ISO calendar date validation (`isValidIsoDate`), waterbody area and lease tenure validators, official source validator, and draft case validator.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js), adding masking for NFDP IDs, cooperative/SHG/FFPO registration IDs, labeled pond/lease/notice/tender/patta/application references, IFSC, UPI, OTPs, and bank account numbers; enforces HTTPS-only external URLs and CSV formula-injection neutralization (`escapeCsvCell`).
  - `catalog.js` — Official dated central & state government sources (`OFFICIAL_SOURCES`), 11 state profiles + `other_state_ut` fallback (`STATE_PROFILES`), 6 plain-language fisheries scheme guides (`FISHERIES_SCHEMES`), 6 clearly labelled illustrative pond/waterbody lease notices (`SAMPLE_LEASE_NOTICES`), 6-stage lifecycle (`APPLICATION_STAGE_DETAILS`), 4-tier correction/objection/appeal ladder (`APPEAL_PATHWAYS`), context-driven district checklist templates (`BASE_CHECKLIST_ITEMS`), and 3 fictional non-PII sample cases (`SAMPLE_CASES`).
  - `engine.js` — Pure functions for source freshness evaluation (`>180 days` stale threshold, missing dates, conflicting custody notices, unavailable URLs), multi-jurisdiction workflow resolution, scheme & notice filtering, notice closing-date countdowns, tailored district checklists, progress calculation, privacy-safe draft creation/chronology updates, and masked JSON/CSV/plain-text exports.
  - `storage.js` — Offline-first browser `localStorage` persistence (`chs_fisheries_scheme_lease_navigator_v1`) with pre-save privacy redaction, corrupt-data recovery, and automatic in-memory fallback for SSR / private browsing.
  - `NavigatorPanels.jsx` & `FisheriesSchemeLeaseNavigator.jsx` — Responsive, accessible workspace reusing `StandardPageHeader` and `EmptyState`/`ErrorState` from `AsyncStatePanel`, keyboard-navigable `tablist` (`ArrowLeft`, `ArrowRight`, `Home`, `End`), live announcer (`aria-live="polite"`), skip link, low-bandwidth compact mode, and print support.
  - `workspace.css` — Mobile-first responsive layout, 44px minimum touch targets, `:focus-visible` outlines, high-contrast non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Explicit Non-Goals
1. **No official submission or fee collection:** Civic Help Setu is an independent informational guide. It does **not** submit scheme applications, file pond lease bids, process payments/earnest money, or transmit user drafts to any server or government portal.
2. **No legal or technical eligibility determination:** All scheme summaries and document checklists are **indicative guidance only**. Final beneficiary eligibility, subsidy amounts, priority order, and waterbody custody are determined exclusively by the competent government authority under active rules.
3. **Traceable, visibly dated sources:** Every time-sensitive portal, circular, and contact reference lists `authority`, `jurisdiction`, `ruleVersion`, `url` (HTTPS `.gov.in` / `.nic.in`), and `lastVerifiedDate`, evaluated against `DEFAULT_REFERENCE_DATE = '2026-12-29'` (stale threshold `180` days).
4. **Explicit handling of stale, unavailable, conflicting, and undated source data:**
   - `src-wb-fisheries-stale` (`lastVerifiedDate: '2026-03-15'`) visibly surfaces `[STALE]` (>180 days) warnings and BL&LRO/DL&LRO/ADF fallback instructions.
   - `src-district-lease-unavailable` (`dataStatus: 'unavailable'`) disables clickable navigation and surfaces Block/Tehsil/Gram Panchayat physical notice board fallback instructions.
   - `src-ap-fisheries-conflict` (`dataStatus: 'conflicting'`) alerts citizens to verify whether Fisheries, Irrigation, Revenue, or Panchayat holds waterbody custody before applying or paying fees.
   - `src-local-circular-undated` (`lastVerifiedDate: null`) triggers `[MISSING-DATE]` caution.
5. **Privacy & synthetic sample data:** Both `SAMPLE_LEASE_NOTICES` and `SAMPLE_CASES` contain strictly **illustrative, fictional, non-PII records** with masked reference identifiers (`[MASKED_REF:**4B]`, etc.). User-entered drafts stay locally in the browser and redact/mask PII, credentials, bank details, and labeled IDs prior to saving or exporting.

## Official Sources Reviewed (`2026-12-29`)
- **Central Portals:** Department of Fisheries (`https://dof.gov.in/`), PMMSY Operational Guidelines PDF (`https://www.dof.gov.in/sites/default/files/2021-12/PMMSY-Guidelines24-June2020.pdf`), National Fisheries Digital Platform (`https://nfdp.dof.gov.in/`), National Fisheries Development Board (`https://nfdb.gov.in/`), myScheme (`https://www.myscheme.gov.in/`), IGOD District Directory (`https://igod.gov.in/districts`), CPGRAMS (`https://pgportal.gov.in/`), India Code (`https://www.indiacode.nic.in/`), National Government Services Portal (`https://services.india.gov.in/`).
- **State Portals:** Uttar Pradesh Fisheries (`https://fisheries.up.gov.in/`) & UP e-Tender (`https://etender.up.nic.in/`), Bihar Directorate of Fisheries (`https://fisheries.bihar.gov.in/`), Odisha Fisheries Citizen Charter (`https://fisheries.odisha.gov.in/en/citizens-charter/`), West Bengal Fisheries (`https://wbfisheries.wb.gov.in/official/`, flagged stale), Assam Fisheries (`https://fisheries.assam.gov.in/`), Maharashtra Fisheries (`https://fisheries.maharashtra.gov.in/`), Madhya Pradesh Fisheries (`https://mpfisheries.gov.in/`), Kerala Fisheries Forms (`https://fisheries.kerala.gov.in/en/department-forms`), Tamil Nadu Fisheries Welfare Schemes PDF (`https://www.fisheries.tn.gov.in/includes/assets/pdf/Start-A-Business/Welfare_Schemes.pdf`), Chhattisgarh Fisheries (`https://agriportal.cg.nic.in/fisheries/`), Andhra Pradesh Fisheries (`https://fisheries.ap.gov.in/`, flagged conflicting-custody check).

## Verification Commands
```bash
npx vitest run src/features/fisheriesSchemeLeaseNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/fisheriesSchemeLeaseNavigator src/learn/routes/fisheries-scheme-pond-lease-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/fisheriesSchemeLeaseNavigator src/learn/routes/fisheries-scheme-pond-lease-navigator.js
npm run contracts:check
npm run services:validate
npm run build
```
