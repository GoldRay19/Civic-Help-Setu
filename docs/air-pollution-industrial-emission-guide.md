# Air Pollution Industrial Emission Complaint and Monitoring Guide (`#7316`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/air-pollution-industrial-emission-guide`
  - Registry file: [`src/learn/routes/air-pollution-industrial-emission-guide.js`](../src/learn/routes/air-pollution-industrial-emission-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/airPollutionIndustrialEmissionGuide/`](../src/features/airPollutionIndustrialEmissionGuide/)
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, monitoring classifier inputs, follow-up entries, and source-correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for OTPs, vehicle plates, IFSC/UPI, house/flat numbers, bank accounts, and pollution-board/RTI/CTO reference IDs; also provides HTTPS-only URL checks and CSV formula-injection escaping.
  - `catalog.js` — Official statutory and portal references (`dataKind: 'official_reference'`), 10 state-specific SPCB/PCC profiles + generic fallback, emission categories, industrial scales, NAAQS 2009 ambient reference table, AQI categories, monitoring source limitations, evidence checklist, follow-up stages, escalation ladder, and transparent edge-case examples (`unavailable` and `conflicting`).
  - `engine.js` — Pure logic for source freshness (`>180 days` stale detection, missing dates/URLs, conflicting/expired/superseded states), state-aware regulator routing (including CAQM NCR override and emergency `112` trigger), monitoring interpretation (`observation_only` vs `indicative_signal` vs `data_gap_or_conflict` vs `regulator_verified_violation`), privacy-safe complaint draft generation, JSON/CSV exports, and correction-draft formatting.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save redaction and safe in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and regulatory glossary (`Air Act 1981`, `NAAQS`, `AQI`, `CAAQMS`, `NAMP`, `OCEMS`, `CTE/CTO`, `CAQM/GRAP`, `PRANA/NCAP`, `ATR`, `Low-Cost Sensor`, `NGT`).
  - `GuidePanels.jsx` — Accessible panels for monitoring interpretation, evidence checklist & draft builder, local follow-up log, escalation ladder, source freshness directory, gap/correction reporting, and glossary.
  - `AirPollutionIndustrialEmissionGuide.jsx` — Responsive, keyboard-accessible main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with CPCB, CAQM, any SPCB/PCC, MoEFCC, or the NGT. Nothing entered here is submitted to any government portal.
2. **No live monitoring integration:** NAAQS 2009 values and AQI categories are static statutory references (`dataKind: 'official_reference'`). This tool does not mirror live CAAQMS, OCEMS, or SAMEER feeds and never implies live status.
3. **Observations vs. verified violations:** Visual plumes, odours, and low-cost sensors are never classified as verified legal violations. Only a verified official SPCB/CPCB/CAQM inspection lab report or final statutory direction order (not merely a show-cause notice) qualifies as a regulator-documented finding.
4. **No invented fees or SLAs:** State-specific complaint fees, citizen-charter response timelines, and NGT filing fees/limitation periods are explicitly marked *"Not verified — check official portal"* rather than estimated.
5. **Illustrative edge-case records:** Two entries in `OFFICIAL_SOURCES` (`src-state-legacy-link`, `src-conflicting-example`) are explicitly flagged `dataKind: 'illustrative_edge_case'` to demonstrate transparent handling of unavailable links and conflicting municipal/estate guidance.
6. **UPPCB stale marker:** `src-uppcb` carries `lastVerifiedDate: '2026-03-10'` to visibly demonstrate the `>180 days` stale warning relative to `2026-12-29` and prompt re-verification.

## Update & Maintenance Process
- Review official URLs, SPCB portals, and NAAQS/GRAP notifications every **90–180 days** (adjust `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`).
- If a link moves, conflicts, or goes offline, mark `dataStatus` as `'stale'`, `'conflicting'`, or `'unavailable'` instead of silently deleting caveats or guessing replacement URLs.
- Contributors can use Tab 7 (*Report Gap*) to generate a sanitized issue description without personal data.
- Re-run tests, lint, security lint, and production build after any catalog or rule update.

## Official Sources Reviewed (`2026-12-29`)
- Air (Prevention and Control of Pollution) Act, 1981: `https://www.indiacode.nic.in/`
- CPCB & SAMEER Guidance: `https://cpcb.gov.in/`
- CPCB NAAQS (Nov 2009): `https://cpcb.gov.in/air-quality-standard/`
- CPCB National AQI Dashboard: `https://airquality.cpcb.gov.in/`
- CPCB OCEMS Portal: `https://cems.cpcb.gov.in/`
- PRANA (NCAP Portal): `https://prana.cpcb.gov.in/`
- CAQM (NCR & Adjoining Areas): `https://caqm.nic.in/`
- PARIVESH (Environmental Clearances): `https://parivesh.nic.in/`
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in/`
- National Green Tribunal (NGT): `https://greentribunal.gov.in/`
- State Boards: MPCB (`mpcb.gov.in`), GPCB (`gpcb.gujarat.gov.in`), DPCC (`dpcc.delhi.gov.in`), UPPCB (`uppcb.com`, flagged stale), HSPCB (`hspcb.gov.in`), RSPCB (`rpcb.rajasthan.gov.in`), TNPCB (`tnpcb.gov.in`), KSPCB (`kspcb.gov.in`), WBPCB (`wbpcb.gov.in`), OSPCB (`ospcboard.org`).

## Verification Commands
```bash
npx vitest run src/features/airPollutionIndustrialEmissionGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/airPollutionIndustrialEmissionGuide src/learn/routes/air-pollution-industrial-emission-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/airPollutionIndustrialEmissionGuide src/learn/routes/air-pollution-industrial-emission-guide.js
npm run build
```
