# Property Registration Appointment, Stamp Duty Reference & Document Defect Navigator (`#6454`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/property-registration-stamp-duty-defect-navigator`
  - Registry file: [`src/learn/routes/property-registration-stamp-duty-defect-navigator.js`](../src/learn/routes/property-registration-stamp-duty-defect-navigator.js) (auto-discovered by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, or `api/[...path].js`).
- **Feature directory:** [`src/features/propertyRegistrationNavigator/`](../src/features/propertyRegistrationNavigator/)
  - `schema.js` — Strict constants, enums (`LOCALITY_TIERS`, `DEED_TYPES`, `BUYER_PROFILES`, `DEFECT_CATEGORIES`, `APPOINTMENT_STAGES`, `RECORD_DATA_STATUSES`), ISO calendar date validation (`isValidIsoDate`), monetary range validation, and form validators.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adding redaction for SHCIL e-Stamp certificate IDs (`IN-...`), SRO/GRN/challan/deed references, parcel/survey/flat numbers, OTPs, IFSC, UPI, and bank account numbers; enforces HTTPS-only URLs and CSV formula-injection neutralization (`escapeCsvCell`).
  - `catalog.js` — Official statutory and state registration portal references (`OFFICIAL_SOURCES`), 11 state/UT jurisdiction profiles + generic fallback (`other_state_ut`), locality-tier variations, identity/witness matrix, common SRO document defect cures, 5-step appointment template, and 3 synthetic non-PII sample presets (`SAMPLE_SCENARIOS`).
  - `engine.js` — Pure functions for source freshness auditing (`>180 days` stale detection, missing dates, conflicting dual portals, unavailable links), state/locality/deed jurisdiction resolution, indicative stamp duty reference calculations (including Section 47A undervaluation alerts, gender/ownership concessions, statutory caps, and explicit `unavailable_rate` refusal when uncurated), identity/witness rules, defect search, local prep entries, and safe JSON/CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence (`chs_property_reg_nav_v1`) with pre-save redaction and memory fallback.
  - `NavigatorPanels.jsx` — Accessible UI panels for the Stamp Duty Reference Estimator, Identity & Witness Matrix, Document Defect Navigator, Private Prep Log & Checklist, and Official Sources Freshness Audit.
  - `PropertyRegistrationNavigator.jsx` — Main responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`) with keyboard-navigable `tablist` (`ArrowRight`, `ArrowLeft`, `Home`, `End`).
  - `workspace.css` — Mobile-first responsive styles, 44px minimum touch targets, `:focus-visible` outlines, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Explicit Non-Goals
1. **Independent informational tool:** Civic Help Setu is not affiliated with any State IGR, Revenue Department, Sub-Registrar Office (SRO), NGDRS, or SHCIL. It does **not** book SRO appointments, adjudicate stamp duty, verify property title/encumbrances, or submit official filings.
2. **Illustrative stamp duty estimates only:** Every computed figure is explicitly labeled **`[ESTIMATE] Not an Official Assessment`**. Actual payable duty depends on Ready Reckoner / Circle Rate / Guideline Value parameters, local municipal/panchayat cesses, and SRO scrutiny. Uncurated deed types or states (`other_state_ut`) return `unavailable_rate` (`[VERIFY-PORTAL]`) rather than guessing percentages.
3. **Time-sensitive claims visibly dated:** Statutory portals and indicative schedules include `effectiveFrom` and `lastVerifiedDate`, audited against a configurable reference date (`DEFAULT_REFERENCE_DATE = '2026-12-29'`, stale threshold `180` days).
4. **Transparent stale, conflicting, and unavailable edge cases:**
   - `src-wbregistration-stale` carries `lastVerifiedDate: '2026-04-15'` (`>180 days`) to visibly trigger stale-data warnings.
   - `src-doris-delhi-conflict` highlights NCT Delhi's transition between legacy DORIS search and active NGDRS Delhi SRO workflows (`dataStatus: 'conflicting'`).
   - `src-district-sro-unavailable-example` (`dataKind: 'illustrative_edge_case'`, `dataStatus: 'unavailable'`) demonstrates offline SRO counter fallback when a local link is unavailable.
5. **Privacy & synthetic non-PII sample data:** `SAMPLE_SCENARIOS` contain zero real names, phone numbers, Aadhaar, PAN, or real addresses. User-entered notes are scrubbed on save and never leave the browser.

## Official Sources Reviewed (`2026-12-29`)
- Registration Act, 1908: `https://www.indiacode.nic.in/handle/123456789/15598`
- Indian Stamp Act, 1899: `https://www.indiacode.nic.in/handle/123456789/15456`
- NGDRS National Portal: `https://ngdrs.gov.in/`
- SHCIL e-Stamping Portal: `https://www.shcilestamp.com/`
- Income Tax Department (PAN Rule 114B / Form 26QB TDS): `https://www.incometax.gov.in/`
- State Portals: IGR Maharashtra (`igrmaharashtra.gov.in`), Kaveri Karnataka (`kaveri.karnataka.gov.in`), TNREGINET Tamil Nadu (`tnreginet.gov.in`), IGRSUP Uttar Pradesh (`igrsup.gov.in`), NGDRS Delhi (`ngdrs.delhi.gov.in`) & DORIS (`doris.delhigovt.nic.in`, marked conflicting/transition), e-Panjiyan Rajasthan (`epanjiyan.rajasthan.gov.in`), GARVI Gujarat (`garvi.gujarat.gov.in`), Registration Kerala (`registration.kerala.gov.in`), IGRS Telangana (`registration.telangana.gov.in`), WB Registration (`wbregistration.gov.in`, flagged stale), MPIGR Sampada (`mpigr.gov.in`), NGDRS Punjab (`ngdrs.punjab.gov.in`), Haryana Jamabandi (`jamabandi.nic.in`).

## Update & Maintenance Process
- Re-verify state rates, women-buyer rebate ceilings, registration fee caps, and portal URLs every **90–180 days** (update `lastVerifiedDate`, `effectiveFrom`, and `NAVIGATOR_META.ruleVersion` in `catalog.js`).
- If a portal migrates or temporarily fails, update `dataStatus` (`'stale'`, `'conflicting'`, or `'unavailable'`) rather than hiding caveats or fabricating URLs.

## Verification Commands
```bash
npx vitest run src/features/propertyRegistrationNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/propertyRegistrationNavigator src/learn/routes/property-registration-stamp-duty-defect-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/propertyRegistrationNavigator src/learn/routes/property-registration-stamp-duty-defect-navigator.js
npm run contracts:check
npm run services:validate
npm run build
```
