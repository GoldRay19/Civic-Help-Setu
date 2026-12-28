# District Solid Waste Processing Plant Capacity, Legacy Waste and Remediation Monitor (`#6477`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/district-solid-waste-plant-remediation-monitor`
  - Registry file: [`src/learn/routes/district-solid-waste-plant-remediation-monitor.js`](../src/learn/routes/district-solid-waste-plant-remediation-monitor.js) (loaded automatically by `src/learn/LearnRoutes.jsx`, so shared routing files like `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/solidWastePlantMonitor/`](../src/features/solidWastePlantMonitor/)
  - `catalog.js` — Official government source references (`dataKind: 'official_reference'`), jurisdiction-tiered rules (`national`, `state`, `district`, `local_body`, `department`), official workflow steps/documents, and clearly labeled fictional sample facility & legacy waste records (`dataKind: 'illustrative_demo'`).
  - `translations.js` — Plain-language UI strings (`en`, `hi`) and SWM glossary (`TPD`, `Mass-Balance Reconciliation`, `MRF`, `RDF`, `WtE`, `Legacy Waste`, `Bio-mining`, `Inerts/Rejects`, `SLF`, `Form IV`, `ULB/SPCB/CPCB/NGT`, `Missing vs. Zero`).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, plus SWM-specific redaction for OTPs, bank/IFSC/UPI values, vehicle registration plates, GPS coordinates, and RTI/SWM/grievance tracking reference IDs.
  - `schema.js` — Strict validators for ISO calendar dates, nullable non-negative numeric metrics, official source URLs, record provenance, and local non-submitting disclosure-request drafts.
  - `engine.js` — Pure logic for freshness/staleness detection (>180 days), capacity utilization, over-capacity detection, mass-balance reconciliation (processed + rejects vs. waste received, flagging >5% gaps or >100% over-reporting without treating missing data as zero), legacy waste remediation progress, filtering, health summaries (excluding superseded records to avoid double counting), state-aware authority escalation routing, and redacted printable draft summary generation.
  - `storage.js` — Offline-first `localStorage` draft storage with automatic pre-save redaction and safe in-memory fallback.
  - `AuthorityAndStepsGuide.jsx` — State-aware ULB → SPCB/PCC → SBM-U/CPCB/CPGRAMS escalation ladder, required steps & documents checklist, and local non-submitting disclosure note builder.
  - `SolidWastePlantMonitor.jsx` — Accessible, responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS supporting `:focus-visible`, `prefers-reduced-motion`, non-color-only status badges, and `@media print`.

## Data Provenance & Official Sources
All `official_reference` entries link to official Indian government/statutory portals with visible `lastVerifiedAt` dates (reviewed `2026-12-28`):

| Reference | Issuing Authority | Source URL |
| --- | --- | --- |
| MoEFCC Official Portal | Ministry of Environment, Forest and Climate Change | `https://moef.gov.in/` |
| SWM Rules 2026 Notification Briefing | PIB / MoEFCC | `https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/jan/doc2026129773501.pdf#page=84` |
| CPCB Municipal Solid Waste Portal | Central Pollution Control Board | `https://cpcb.gov.in/` |
| SBM-Urban 2.0 & Dumpsite Remediation (DRAP) | Ministry of Housing and Urban Affairs | `https://sbmurban.org/` |
| India Code (Environment Protection Act) | Legislative Dept., Ministry of Law & Justice | `https://www.indiacode.nic.in/` |
| National Green Tribunal (NGT) | NGT | `https://www.greentribunal.gov.in/` |
| CPGRAMS Public Grievance Portal | DARPG | `https://pgportal.gov.in/` |
| MPCB | Maharashtra Pollution Control Board | `https://mpcb.gov.in/` |
| PMC | Pune Municipal Corporation | `https://www.pmc.gov.in/` |
| BMC | Brihanmumbai Municipal Corporation | `https://portal.mcgm.gov.in/` |
| KSPCB | Karnataka State Pollution Control Board | `https://kspcb.karnataka.gov.in/` |
| BBMP | Bruhat Bengaluru Mahanagara Palike | `https://bbmp.gov.in/` |
| TNPCB | Tamil Nadu Pollution Control Board | `https://tnpcb.gov.in/` |
| Greater Chennai Corporation | GCC | `https://chennaicorporation.gov.in/` |
| MPPCB | Madhya Pradesh Pollution Control Board | `https://mppcb.mp.gov.in/` |
| DPCC | Delhi Pollution Control Committee | `https://dpcc.delhi.gov.in/` |
| UPPCB | Uttar Pradesh Pollution Control Board | `https://www.uppcb.up.gov.in/` |

## Privacy-Safe Sample Data (`dataKind: 'illustrative_demo'`)
All facility, dumpsite, and inspection records in `DEMO_FACILITY_RECORDS` are fictional sample records demonstrating:
- `verified` — balanced capacity, mass-balance within 5%, staged legacy remediation milestones
- `conflicting` — overlapping disclosures with conflicting legacy clearance totals, over-capacity intake, and unaccounted mass-balance gap
- `stale` — `lastVerifiedAt` older than 180 days
- `unavailable` — missing/unreachable primary source link (missing numeric values remain `null` / "Not disclosed", never coerced to `0`)
- `incomplete` — missing reporting period dates, reject tonnage, and reclaimed area
- `superseded` — historical `v1` record explicitly excluded from active totals to avoid double counting

**No live government feed is connected.** No phone numbers, personal emails, fees, deadlines, street addresses, or private operator identities are fabricated. The workflow does **not** claim to submit grievances/applications or issue legal compliance verdicts.

## Verification Commands
```bash
npx vitest run src/features/solidWastePlantMonitor src/learn/LearnRoutes.test.jsx
npx eslint src/features/solidWastePlantMonitor src/learn/routes/district-solid-waste-plant-remediation-monitor.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/solidWastePlantMonitor src/learn/routes/district-solid-waste-plant-remediation-monitor.js
```
