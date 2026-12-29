# Municipal Streetlight Asset Failure, Repair SLA and Repeat-Outage Tracker (`#6445`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/municipal-streetlight-sla-repeat-outage-tracker`
  - Registry file: [`src/learn/routes/municipal-streetlight-sla-repeat-outage-tracker.js`](../src/learn/routes/municipal-streetlight-sla-repeat-outage-tracker.js)
  - Automatically discovered by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx) via `import.meta.glob('./routes/*.js')`. Zero shared hot files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `Admin.jsx`, `api/[...path].js`, or existing streetlight modules) were modified.
- **Feature directory:** [`src/features/municipalStreetlightSlaTracker/`](../src/features/municipalStreetlightSlaTracker/)
  - `schema.js` — Strict enums, real Gregorian ISO date validation (`isValidIsoDate`), UTC day-difference helper, HTTPS-only official `.gov.in` / `.nic.in` / `.kmcgov.in` URL validation (`isOfficialGovernmentUrl`), public asset stencil code validation (rejecting phone, email, Aadhaar, and PAN), source-record validator, and closure-update validator.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js). Adds masking for acknowledgement/docket references (`[MASKED_ACK:***XYZ]`), UPI/IFSC/OTP/card numbers, reporter/address labels, decimal GPS coordinates, disallowed upload keys (`photo`, `video`, `file`, `exif`, etc.), and RFC 4180 CSV formula-injection neutralization (`escapeCsvCell`).
  - `catalog.js` — Multi-state, multi-district, department, locality-tier, and service-variation catalog with 10 jurisdiction profiles (including explicit `other_state_ut` non-substitution fallback), 8 department tracks, 7 service variations, 8 failure types (including life-safety electrical hazard triage), 25 dated source records (verified, incomplete, conflicting, stale >180 days, missing-date, and unavailable simulation), required minimal facts checklist, closure evidence checklist, 4-tier escalation ladder, plain-language glossary, and 6 synthetic zero-PII sample records (`SAMPLE_ASSET_RECORDS`).
  - `engine.js` — Pure deterministic functions for source freshness evaluation, source health summary & filtering, jurisdiction/ownership/SLA workflow resolution, draft validation & PII scrubbing, SLA tracking strictly from official receipt due dates (never fabricating unverified SLAs), repeat-outage & premature-closure grouping (exact asset code OR ward + normalized corridor to avoid cross-ward same-street merges), immutable closure evidence/reopen updates, dashboard summary metrics, and redacted JSON/CSV/TXT exports.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs_municipal_streetlight_sla_tracker_v1`) with zero writes before explicit opt-in, automatic pre-save redaction, full purge on withdrawal, and in-memory SSR/restricted-storage fallback.
  - `TrackerPanels.jsx` & `MunicipalStreetlightSlaTracker.jsx` — Responsive, keyboard-accessible workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Scoped mobile-first styles (`msl-` prefix), >=44px touch targets, `:focus-visible` focus rings, non-color-only text status badges, `prefers-reduced-motion`, and `@media print`.

## Acceptance Criteria & Integrity Guarantees
1. **Correct authority, steps, and documents:** Users configure state/municipality profile, optional district/town, locality tier, department/ownership track, service variation, failure type, and access context to get a clear authority, ownership check, plain-language steps, minimal checklist, and escalation ladder.
2. **Traceable, visibly dated time-sensitive claims:** Every source entry displays authority, HTTPS government URL, jurisdiction, rule version, SLA caveat, and `lastVerifiedDate` evaluated against `defaultReferenceDate` (`2026-12-29`, stale threshold `180` days).
   - `src-smartcities-stale` (`lastVerifiedDate: '2026-04-10'`) triggers `[STALE]`.
   - `src-dl-mcd-conflict` and `src-up-jansunwai-conflict` trigger `[CONFLICT]`.
   - `src-tn-gcc-dir`, `src-mh-bmc-sankalan`, and `src-mh-bmc-rti-e04` trigger `[INCOMPLETE]` where publication/revision dates or fault-class SLAs require local confirmation.
   - `src-edge-missing-date` (`dataKind: 'synthetic_edge_case'`) triggers `[MISSING-DATE]`.
   - `src-edge-unavailable` (`dataKind: 'synthetic_edge_case'`, `sourceUrl: null`) triggers `[UNAVAILABLE]`, suppresses the clickable link, and surfaces fallback contacts.
3. **No unbacked live submission or eligibility claims:** Explicitly discloses that Civic Help Setu is an independent civic guide with no live municipal portal submission, dispatch, ticket sync, or legal/technical eligibility verification. SLA overdue/on-track badges run only on user-entered official receipt due dates.
4. **Privacy & synthetic sample data:** Zero real personal data in docs or `SAMPLE_ASSET_RECORDS` (all invented ward/corridor labels, `DEMO-` pole codes, and `[MASKED_ACK:***...]` tokens). File/photo/EXIF uploads are blocked, reporter details are scrubbed, and `localStorage` is strictly opt-in.

## Official Sources Reviewed (Reused from Verified Repository Catalog)
- Central & Directories: `https://mohua.gov.in/`, `https://powermin.gov.in/`, `https://cercind.gov.in/`, `https://www.indiacode.nic.in/`, `https://nhai.gov.in/`, `https://morth.nic.in/`, `https://pgportal.gov.in/`, `https://rtionline.gov.in/`, `https://www.india.gov.in/official-website-states-and-union-territories`, `https://igod.gov.in/districts`, `https://services.india.gov.in/`, `https://smartcities.gov.in/` (stale snapshot demonstration).
- Municipal & State: Greater Chennai Corporation (`chennaicorporation.gov.in/gcc/complaints/`, `erp.chennaicorporation.gov.in/pgr/citizen/BeforeReg.do`, `erp.chennaicorporation.gov.in/pgr/`), BMC/MCGM Mumbai (`www.mcgm.gov.in/...SANKALAN%20FAQ...pdf#page=159`, `portal.mcgm.gov.in/...RTI_E04.pdf#page=3`, `portal.mcgm.gov.in/irj/portal/anonymous?...`), Nagpur (`nagpur.gov.in/`), Ahmedabad (`ahmedabadcity.gov.in/`), Delhi MCD (`mcdonline.nic.in/`, split-ownership conflict), Bengaluru BBMP (`bbmp.gov.in/`), Kolkata KMC (`www.kmcgov.in`), UP Jansunwai (`jansunwai.up.nic.in/`, routing conflict).

## Verification Commands
```bash
npx vitest run src/features/municipalStreetlightSlaTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalStreetlightSlaTracker src/learn/routes/municipal-streetlight-sla-repeat-outage-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalStreetlightSlaTracker src/learn/routes/municipal-streetlight-sla-repeat-outage-tracker.js
npm run contracts:check
npm run services:validate
npm run build
```
