# Public Forest Produce Transit Pass and Community Collection Rights Guide (`#6452`)

## Route & Conflict-Free File Map
- **Auto-discovered Learn route:** `/learn/forest-produce-transit-pass-community-rights-guide`
  - [`src/learn/routes/forest-produce-transit-pass-community-rights-guide.js`](../src/learn/routes/forest-produce-transit-pass-community-rights-guide.js) — automatically loaded by [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx) with zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/data/services.js`.
- **Feature directory:** [`src/features/forestProduceTransitGuide/`](../src/features/forestProduceTransitGuide/)
  - `schema.js` — Domain enums (`PRODUCE_CATEGORIES`, `ORIGIN_TENURES`, `MOVEMENT_SCOPES`, `DISTRICT_TIERS`, `DEPARTMENT_TRACKS`, `SERVICE_VARIATIONS`, `SOURCE_DATA_STATUSES`), strict HTTPS official-host allowlist (`ALLOWED_OFFICIAL_HOSTS`), strict calendar date validator (`isValidIsoDate`), and boundary validators.
  - `privacy.js` — Reuses [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js) and [`src/utils/safeContent.js`](../src/utils/safeContent.js), adding masking/redaction for vehicle plates, transit pass/NOC/challan IDs, compartment/beat/khasra references, bank IFSC/UPI/OTP, name cues, HTTPS-only URLs, and spreadsheet formula-injection neutralization (`escapeCsvCell`).
  - `storage.js` — SSR-safe `localStorage` persistence (`chs_forest_produce_transit_guide_v1`) with automatic in-memory fallback, zero initial writes on mount, and explicit reset/clear.
  - `catalog.js` — Dated official government sources (central & 12 states + `other_state_ut` generic fallback), 7 produce categories, 6 land/right origins, 4 movement scopes, 4 district tiers, 4 department tracks, 4 service channels, rule-mapped document checklist, 5-step process guide, 4-tier escalation ladder, and 4 synthetic non-PII sample scenarios (`SAMPLE_SCENARIOS`).
  - `engine.js` — Pure functions for source freshness evaluation (`>180 days` stale threshold, missing dates, unavailable portals, conflicting field notices, superseded rules), multi-jurisdiction authority & permit posture routing, Produce × Location comparison, checklist readiness calculation, privacy-safe draft creation, and masked Plain-Text / CSV / JSON exports.
  - `GuidePanels.jsx` & `ForestProduceTransitGuide.jsx` — Accessible 5-tab workspace using `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), keyboard ARIA `tablist` navigation, and non-submission/non-uniformity safeguards.
  - `workspace.css` — Mobile-first responsive grid, 44px touch targets, `:focus-visible` focus rings, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Safeguards, Assumptions & Explicit Non-Goals
1. **No application submission or eligibility verification:** Civic Help Setu is an independent civic guide. It does **not** connect to NTPS, PARIVESH, or State Forest portals, does **not** submit transit pass applications, does **not** generate QR passes or NOCs, and does **not** verify land title, species exemption, or legal eligibility.
2. **Non-uniformity safeguard:** Rules vary significantly across states, districts/Fifth Schedule PESA blocks, land/right origins (recognized CFR vs IFR vs Private Revenue Land vs Reserved Forest), produce categories (non-nationalized MFP vs nationalized Tendu/Kendu leaves vs non-forest bamboo vs commercial timber), and transport modes (head-load livelihood disposal under FRA Rule 2(1)(d) vs inter-state motorized transit).
3. **Traceable & visibly dated sources with transparent degradation (`DEFAULT_REFERENCE_DATE = '2026-12-29'`):**
   - `src-kl-forest-stale` (`lastVerifiedDate: '2026-03-10'`) explicitly surfaces `[STALE]` (>180 days) caution.
   - `src-od-tt-unavailable` (`dataStatus: 'unavailable'`) suppresses clickable links and displays Range/DFO/ITDA offline fallback guidance.
   - `src-cg-forest-conflicting` and `src-jh-forest-portal` (`dataStatus: 'conflicting'`) highlight conflicting Forest Dept vs Gram Sabha/CFR/MFP Federation field practices.
   - `src-hp-forest` (`lastVerifiedDate: null`) triggers `[MISSING-DATE]` caution.
   - `src-central-ifa-bamboo-pre2017` (`dataStatus: 'superseded'`) points users to the 2017 Amendment (`src-central-ifa-bamboo-2017`).
4. **Privacy & non-PII sample data:** File uploads are absent (`<input type="file">` never used). `SAMPLE_SCENARIOS` use fictional cluster/tehsil names and masked references (`[MASKED_REF:***4A]`) with zero real personal data.

## Official Sources Reviewed (`2026-12-29`)
- Central: NTPS (`https://ntps.nic.in/`), MoEF&CC (`https://moef.gov.in/`), PARIVESH (`https://parivesh.nic.in/`), MoTA FRA Portal (`https://forestrights.tribal.gov.in/`), TRIFED (`https://trifed.tribal.gov.in/`), Ministry of Panchayati Raj (`https://panchayat.gov.in/`), India Code (`https://indiacode.gov.in/`), NALSA (`https://nalsa.gov.in/`), CPGRAMS (`https://pgportal.gov.in/`), RTI Online (`https://rtionline.gov.in/`).
- State Portals: Maharashtra (`mahaforest.gov.in`, `tribal.maharashtra.gov.in`), Madhya Pradesh (`forest.mponline.gov.in`, `tribal.mp.gov.in`), Odisha (`stsc.odisha.gov.in`; TT portal flagged unavailable), Chhattisgarh (`forest.cg.gov.in`, flagged conflicting), Jharkhand (`forest.jharkhand.gov.in`, flagged conflicting), Karnataka (`aranya.gov.in`), Kerala (`keralaforest.gov.in`, flagged stale), Gujarat (`forests.gujarat.gov.in`), Uttarakhand (`forest.uk.gov.in`), Himachal Pradesh (`hpforest.gov.in`, missing verification date), Tamil Nadu (`forests.tn.gov.in`), Telangana (`forests.telangana.gov.in`), plus generic `other_state_ut` fallback.

## Verification Commands
```bash
npx vitest run src/features/forestProduceTransitGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/forestProduceTransitGuide src/learn/routes/forest-produce-transit-pass-community-rights-guide.js
npm run lint:security
npm run contracts:check
npm run services:validate
npm run build
```
