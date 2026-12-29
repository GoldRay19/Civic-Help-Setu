# District Land Record Map Boundary Mismatch & Survey Request Case Tracker (`#6453`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/district-land-map-boundary-mismatch-survey-tracker`
  - Registry file: [`src/learn/routes/district-land-map-boundary-mismatch-survey-tracker.js`](../src/learn/routes/district-land-map-boundary-mismatch-survey-tracker.js) (auto-discovered by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`).
- **Feature directory:** [`src/features/districtLandMapMismatchTracker/`](../src/features/districtLandMapMismatchTracker/)
  - `schema.js` — Strict enums (`DISCREPANCY_TYPES`, `LOCALITY_TIERS`, `DEPARTMENT_TRACKS`, `SERVICE_VARIATIONS`, `SURVEY_STAGES`, `SOURCE_DATA_STATUSES`), ISO calendar date validation (`isValidIsoDate`), area comparison validation, and case/milestone validators.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js), adding masking for ULPIN/Bhu-Aadhaar, labeled survey/khasra/khata/mojni/inward references, IFSC, UPI, OTPs, and bank accounts; enforces HTTPS-only URLs and CSV formula-injection neutralization (`escapeCsvCell`).
  - `catalog.js` — Plain-language 3-layer record explainers (Textual RoR, Cadastral Map, On-Ground Boundary), 7 discrepancy diagnoses, 11 state/UT jurisdiction profiles + explicit `other_state_ut` fallback, 4 district/locality tiers, 4 department tracks, certified-copy guidance, 6-stage survey lifecycle, objection evidence checklist, 4-tier revenue-office escalation ladder, dated official government sources, and 3 synthetic non-PII sample cases (`SAMPLE_CASES`).
  - `engine.js` — Pure functions for source freshness evaluation (`>180 days` stale threshold, missing dates, conflicting custody notices, unavailable links), multi-jurisdiction workflow resolution, factual area variance comparison, survey stage progress calculation, privacy-safe case creation/chronology updates, and masked JSON/CSV/plain-text exports.
  - `storage.js` — Offline-first browser `localStorage` persistence (`chs_district_land_mismatch_v1`) with pre-save redaction and automatic in-memory fallback.
  - `TrackerPanels.jsx` & `DistrictLandMapMismatchTracker.jsx` — Responsive, accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with keyboard-navigable `tablist` (`ArrowLeft`, `ArrowRight`, `Home`, `End`).
  - `workspace.css` — Mobile-first layout, 44px minimum touch targets, `:focus-visible` focus rings, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Explicit Non-Goals
1. **No ownership or boundary determination:** Civic Help Setu is an independent resident guide. It does **not** verify land title, determine ownership or possession, establish lawful boundary lines, adjudicate encroachment, or state which map/record legally prevails.
2. **No official submission or live portal integration:** The workflow does **not** submit demarcation, clerical correction, certified-copy, or appeal applications to any government portal.
3. **Traceable, visibly dated sources:** Time-sensitive portal references and state notes carry `lastVerifiedDate`, `ruleVersion`, `jurisdiction`, and `authority`, checked against a configurable reference date (`DEFAULT_REFERENCE_DATE = '2026-12-29'`, stale threshold `180` days).
4. **Explicit handling of stale, unavailable, conflicting, and incomplete sources:**
   - `src-wb-banglarbhumi` (`lastVerifiedDate: '2026-04-12'`) visibly triggers `[STALE]` (>180 days) warnings.
   - `src-od-bhulekh-unavailable` (`dataStatus: 'unavailable'`) suppresses clickable navigation and surfaces Tahasil Record Room and Jana Sunani fallbacks.
   - `src-dl-revenue-conflict` (`dataStatus: 'conflicting'`) highlights rural vs Section 507 urbanised village custody checks (Revenue SDM vs MCD/DDA).
   - `src-district-survey-incomplete-example` (`lastVerifiedDate: null`) triggers `[MISSING-DATE]` caution.
5. **Privacy & synthetic sample data:** `SAMPLE_CASES` use fictional training labels and masked references (`[MASKED_REF:***4A]`, etc.) with zero real personal data. User drafts never leave the browser and strip/mask Aadhaar, PAN, phone, GPS coordinates, ULPIN, and labeled parcel/inward IDs before local saving or export.

## Official Sources Reviewed (`2026-12-29`)
- Central Frameworks: DoLR DILRMP (`https://dolr.gov.in/`), IGOD District Directory (`https://igod.gov.in/districts`), India Code (`https://www.indiacode.nic.in/`), National Government Services Portal (`https://services.india.gov.in/`).
- State Portals: Mahabhulekh (`bhulekh.mahabhumi.gov.in`), Mahabhunakasha (`mahabhunakasha.mahabhumi.gov.in/27/`), e-Mojni v2 (`emojni2.mahabhumi.gov.in`), Karnataka Bhoomi/Mojini (`landrecords.karnataka.gov.in`), UP Bhulekh (`upbhulekh.gov.in`) & UP Bhunaksha (`upbhunaksha.gov.in`), Tamil Nadu Land e-Services (`eservices.tn.gov.in`), Rajasthan Apna Khata (`apnakhata.rajasthan.gov.in`) & BhuNaksha (`bhunaksha.rajasthan.gov.in`), West Bengal BanglarBhumi (`banglarbhumi.gov.in`, flagged stale), Bihar Bhumi (`biharbhumi.bihar.gov.in`), Haryana Jamabandi (`jamabandi.nic.in`), Kerala Ente Bhoomi (`entebhoomi.kerala.gov.in`), Odisha Bhulekh (`bhulekh.ori.nic.in`, marked unavailable) & Jana Sunani (`janasunani.odisha.gov.in`), NCT Delhi Revenue (`revenue.delhi.gov.in`, flagged conflicting/transition).

## Verification Commands
```bash
npx vitest run src/features/districtLandMapMismatchTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtLandMapMismatchTracker src/learn/routes/district-land-map-boundary-mismatch-survey-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtLandMapMismatchTracker src/learn/routes/district-land-map-boundary-mismatch-survey-tracker.js
npm run contracts:check
npm run services:validate
npm run build
```
