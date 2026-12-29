# Road Accident Victim Emergency Support and Compensation Navigator (`#7288`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/road-accident-emergency-compensation-navigator`
  - Registry file: [`src/learn/routes/road-accident-emergency-compensation-navigator.js`](../src/learn/routes/road-accident-emergency-compensation-navigator.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, so shared files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/roadAccidentEmergencyCompensationNavigator/`](../src/features/roadAccidentEmergencyCompensationNavigator/)
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, scenario inputs, and local correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for driving licences, vehicle plates, IFSC/UPI, FIR/MLC/TMS/eDAR/claim/policy/account numbers; enforces HTTPS-only source URLs, validated `tel:` helplines, and CSV formula-injection escaping.
  - `catalog.js` — Official statutory and helpline references (`dataKind: 'official_reference'`), 9 State/UT profiles + Pan-India fallback, 7 distinct scheme/legal pathways, offline document checklist, timeline milestones, assistance channels, and explicit edge cases (`src-sc-sec166-limitation` marked `conflicting`, `src-up-state-portal` marked `stale`, `src-legacy-state-link` marked `unavailable`).
  - `engine.js` — Pure logic for emergency-first gating, pathway branching by incident/vehicle/hospital/employment status, source freshness auditing (`>180 days`), non-binding timeline estimation, privacy-safe CSV/offline prep-sheet generation, and redacted local correction drafts.
  - `storage.js` — Consent-gated `localStorage` persistence with strict sanitization and in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and plain-language glossary.
  - `NavigatorPanels.jsx` — Accessible panels for Documents, Route Comparison, Deadlines/Timeline, Official Assistance, Source Freshness Search, Privacy Controls, Gap Reporting, and Glossary.
  - `RoadAccidentEmergencyCompensationNavigator.jsx` — Responsive, keyboard-navigable workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `ErrorState`, `EmptyState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational tool:** Civic Help Setu is NOT affiliated with MoRTH, NHA, NALSA, police, insurers, hospitals, or MACT. Nothing entered here is submitted on any citizen's behalf.
2. **Emergency-first, no diagnosis or legal verdict:** Active emergency selections halt administrative steps and highlight `112` / `108` / `1033`. The tool never determines whether an injury legally qualifies as "grievous hurt", never guarantees compensation outcomes, and never declares a claim definitively time-barred.
3. **Contested Section 166(3) limitation handling:** Statutory text sets a 6-month MACT filing window, but its constitutional validity is pending Supreme Court adjudication (*Bhagirathi Dash v. Union of India* and connected matters, with reported interim directions against dismissing claims purely as time-barred). This is explicitly marked `[CONFLICTING]` rather than flattened into a definitive rule.
4. **No invented fees or SLAs:** State-specific MACT court fees, local document attestation fees, and district portal SLAs are explicitly marked *"Not verified — check official portal / DLSA (15100)"*.
5. **Sensitive data minimization:** No document uploads, Aadhaar, PAN, DL, FIR, MLC, vehicle registration, phone, email, or bank fields are requested. Browser storage writes nothing without explicit opt-in consent.
6. **Illustrative & stale records:** `src-up-state-portal` (`lastVerifiedDate: '2026-03-15'`) demonstrates `>180 days` stale detection relative to `GUIDE_META.referenceDate` (`2026-12-29`). `src-legacy-state-link` (`dataKind: 'illustrative_edge_case'`) demonstrates transparent handling of missing/unavailable URLs.

## Data-Update & Maintenance Process
1. Review official URLs, scheme notifications, court-limitation status, and state SHA / Claims Enquiry Officer circulars every **90–180 days** (update `GUIDE_META.ruleVersion`, `GUIDE_META.referenceDate`, and individual `lastVerifiedDate` values in `catalog.js`).
2. If a legal provision is under court challenge or state guidance conflicts, mark `dataStatus: 'conflicting'` and link to the official court/portal reference rather than choosing one interpretation silently.
3. If an official circular URL breaks or is unpublished, set `url: ''` and `dataStatus: 'unavailable'` instead of guessing replacement links.
4. Re-check **Section 166(3)** (`src-sc-sec166-limitation`) immediately after any final Supreme Court judgment.
5. Run all unit, UI, SSR, lint, security lint, and production build checks after every update.

## Official Sources Reviewed (`2026-12-29`)
- Motor Vehicles Act, 1988 (Sections 134A, 161, 162, 164, 166): `https://www.indiacode.nic.in/`
- Cashless Treatment / PM-RAHAT Notifications (`S.O. 2015(E)`, `S.O. 2489(E)`, `S.O. 952(E)`): `https://egazette.gov.in/`, `https://pib.gov.in/`
- MoRTH & eDAR: `https://morth.nic.in/`
- Rah-Veer (Good Samaritan) Scheme: `https://www.myscheme.gov.in/`
- Hit-and-Run Compensation Scheme, 2022 (MVAF): `https://www.gicouncil.in/`
- Section 166(3) Pending Adjudication Context: `https://www.sci.gov.in/`
- Helplines & Agencies: ERSS `112` (`https://112.gov.in/`), NHM `108` (`https://nhm.gov.in/`), NHAI `1033` (`https://nhai.gov.in/`), NHA / PM-RAHAT `14555` (`https://nha.gov.in/`), NALSA `15100` (`https://nalsa.gov.in/`), e-Courts (`https://services.ecourts.gov.in/`), ESIC (`https://www.esic.gov.in/`), CPGRAMS (`https://pgportal.gov.in/`).
- State Legal Services Authorities: `dslsa.org`, `legalservices.maharashtra.gov.in`, `kslsa.kar.nic.in`, `tnlegalservices.tn.gov.in`, `upslsa.up.nic.in`, `gujaratlsa.org`, `kelsa.nic.in`, `wbslsa.bangla.gov.in`, `rlsa.gov.in`.
- UP Transport reference (flagged stale): `https://uptransport.upsdc.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/roadAccidentEmergencyCompensationNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/roadAccidentEmergencyCompensationNavigator src/learn/routes/road-accident-emergency-compensation-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/roadAccidentEmergencyCompensationNavigator src/learn/routes/road-accident-emergency-compensation-navigator.js
npm run build
```
