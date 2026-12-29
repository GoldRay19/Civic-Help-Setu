# Municipal Septage Treatment Facility Service Area and Disposal Receipt Verification (`#6476`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/municipal-septage-treatment-directory`
  - Registry file: [`src/learn/routes/municipal-septage-treatment-directory.js`](../src/learn/routes/municipal-septage-treatment-directory.js) (loaded automatically by `src/learn/LearnRoutes.jsx`, leaving shared routing files like `src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, and `src/locales/*.json` untouched).
- **Feature directory:** [`src/features/municipalSeptageDirectory/`](../src/features/municipalSeptageDirectory/)
  - `catalog.js` — Official government source references (`dataKind: 'official_reference'`), facility types, accepted vs. prohibited waste categories, state/district/department variations, 6-step disposal procedures, receipt verification checklist and red flags, municipal escalation ladder, and clearly labeled fictional sample records (`dataKind: 'illustrative_demo'`).
  - `translations.js` — Plain-language UI copy (`en`, `hi`) and glossary (`Septage / Faecal Sludge`, `FSTP`, `Co-Treatment STP`, `Service Area`, `ULB`, `Scheduled Desludging`, `Disposal Receipt`, `SPCB / PCC`, `Manual Scavengers Act, 2013`).
  - `privacy.js` — Reuses `src/services/septicDesludgingSafetyService.js` (`containsSensitivePII`), `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`), and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`) plus redaction for OTPs, passwords, PINs, IFSC/UPI/card/bank details, coordinates, and receipt/grievance tokens; blocks disallowed file uploads.
  - `schema.js` — Strict validators for ISO dates, HTTPS government/mission URLs, source/facility records, and local operator/unsafe-dumping escalation drafts.
  - `engine.js` — Pure logic reusing `evaluateFreshness` from `src/services/septicDesludgingSafetyService.js` for freshness/staleness (`>90` days), effective status resolution, facility filtering, data-health summary, state/district/department authority routing, non-authoritative receipt checklist evaluation, and redacted escalation summary generation.
  - `storage.js` — Offline-first `localStorage` draft storage with automatic pre-save redaction and safe in-memory fallback.
  - `SeptageGuidancePanels.jsx` — Interactive panels for Authority & Procedures, Receipt Verification & Red Flags, and Operator Report & Unsafe Dumping Escalation.
  - `MunicipalSeptageDirectory.jsx` — Responsive, accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS supporting `:focus-visible`, `prefers-reduced-motion`, non-color-only status badges, and `@media print`.

## Data Provenance & Official Sources
All `official_reference` entries link to official government or national mission portals with visible `lastVerifiedAt` dates (reviewed `2026-12-26` to `2026-12-28`):

| Reference | Issuing Authority | Jurisdiction | Source URL |
| --- | --- | --- | --- |
| Ministry of Housing and Urban Affairs (MoHUA) | MoHUA, GoI | All India | `https://mohua.gov.in/` |
| Swachh Bharat Mission (Urban) 2.0 Portal | MoHUA, GoI | All India | `https://sbmurban.org/` |
| CPHEEO SOP — Cleaning of Sewers & Septic Tanks (2018) | CPHEEO, MoHUA | All India | `https://cpheeo.gov.in/upload/whatsnew/5c0a06f7137beSOP%20for%20cleaning%20of%20Sewers%20%26%20Septic%20Tanks.pdf` |
| India Code — Manual Scavengers Act, 2013 | Legislative Dept., GoI | All India | `https://www.indiacode.nic.in/` |
| Central Pollution Control Board (CPCB) | CPCB, MoEFCC | All India | `https://cpcb.nic.in/` |
| CPGRAMS Public Grievance Redress Portal | DARPG, GoI | All India | `https://pgportal.gov.in/` |
| Swachh Maharashtra Mission (Urban) | UDD, Maharashtra | Maharashtra | `https://swachh.maharashtra.gov.in/` |
| Maharashtra Pollution Control Board (MPCB) | MPCB | Maharashtra | `https://www.mpcb.gov.in/` |
| Tamil Nadu FSSM Governance Platform | DMA (MAWS), TN | Tamil Nadu | `https://fssm.cma.tn.gov.in/` |
| Tamil Nadu Pollution Control Board (TNPCB) | TNPCB | Tamil Nadu | `https://tnpcb.gov.in/` |
| H&UDD Odisha | H&UDD, Odisha | Odisha | `https://hud.odisha.gov.in/` |
| BMC Bhubaneswar — Septage Management | BMC | Odisha | `https://www.bmc.gov.in/programs/septage-management` |
| Municipal Corporation Ajmer — Grievances | Ajmer ULB | Rajasthan | `https://www.lsg.urban.rajasthan.gov.in/content/raj/udh/ulb-ajmer/en/feedback---grievances.html` |
| Karnataka State Pollution Control Board (KSPCB) | KSPCB | Karnataka | `https://kspcb.karnataka.gov.in/` |
| Delhi Pollution Control Committee (DPCC) | DPCC | Delhi | `https://www.dpcc.delhigovt.nic.in/` |

## Privacy-Safe Sample Data & Scope Limits
- All facility cards in `DEMO_FACILITY_RECORDS` carry `dataKind: 'illustrative_demo'` and `[Sample]` labels demonstrating `verified`, `stale` (>90 days), `superseded`, `unavailable`, and `conflicting` states without fabricating real personal contacts, fees, street addresses, or active licence IDs.
- **No live government integration:** This guide does not connect to live municipal registries, verify active operator licences or facility intake slots, verify disposal receipts against government servers, or submit grievances on your behalf.

## Verification Commands
```bash
npx vitest run src/features/municipalSeptageDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalSeptageDirectory src/learn/routes/municipal-septage-treatment-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalSeptageDirectory src/learn/routes/municipal-septage-treatment-directory.js
npm run build
```
