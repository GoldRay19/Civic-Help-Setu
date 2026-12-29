# Biomedical Waste Facility Complaint and Compliance Information Guide (`#7315`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/biomedical-waste-complaint-compliance-guide`
  - Registry file: [`src/learn/routes/biomedical-waste-complaint-compliance-guide.js`](../src/learn/routes/biomedical-waste-complaint-compliance-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/locales/*.json`), keeping the PR conflict-free.
- **Feature directory:** [`src/features/biomedicalWasteComplaintGuide/`](../src/features/biomedicalWasteComplaintGuide/)
  - `catalog.js` — Source-grounded BMWM Rules, 2016 (as amended 2018/2019) and EPA 1986 (post-Jan Vishwas Act, 2023) catalog: Schedule I categories (`Yellow`, `Red`, `White`, `Blue`), facility types, incident categories, jurisdiction profiles (`MH`, `KA`, `TN`, `KL`, `GJ`, `DL` `[OUTDATED]`, `UP` `[CONFLICT]`, `OTHER` `[INCOMPLETE]`), rules/fees/deadlines table, official HTTPS sources, `illustrative_demo` unavailable record, adaptive evidence checklist, escalation ladder, glossary, and read-only cross-links to existing Civic Help Setu tools.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Adds biomedical-specific patient-identity redaction (UHID, MRN, IPD/OPD, ward/bed labels, bar-code manifests, case sheets, discharge summaries, labeled names), Aadhaar/PAN/phone/email/UPI/bank/IFSC/OTP/high-precision GPS masking, HTTPS-only `.gov.in`/`.nic.in` allowlist enforcement, masked incident reference checks, disallowed upload key rejection, and CWE-1236 CSV formula neutralization.
  - `schema.js` — Strict validators for ISO dates, official source records, incident entries, and correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, jurisdiction routing, urgent safety warnings, adaptive checklists, rules matrix, non-binding follow-up reminders, source filtering/health summary, redacted `.txt`/`.json`/`.csv` exports, and unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs.biomedical_waste_complaint_guide.v1`) with zero writes prior to opt-in, automatic pre-save redaction, full purge on withdrawal, corrupt-payload recovery, and SSR/private-mode memory fallback.
  - `GuidePanels.jsx` — Accessible panels for Route & Safety, Schedule I & Rules Matrix, Evidence & Redaction Scratchpad, Local Incident Log, Escalation & Glossary, Official Sources Directory, and Correction Report Draft.
  - `BiomedicalWasteComplaintGuide.jsx` — Responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — Mobile-first CSS (`bmw-` prefix), non-color-only text status badges, `:focus-visible` outlines, ≥44px touch targets, `prefers-reduced-motion`, and `@media print` styling.

## Assumptions & Scope Boundaries
- **Independent informational tool:** Not affiliated with CPCB, MoEF&CC, any SPCB/PCC, municipal body, or tribunal.
- **No live integration:** Does not submit complaints, fetch live acknowledgement statuses, query CBWTF schedules, or confirm official action.
- **Penalty note (EPA 1986 Section 15):** Reflects the Jan Vishwas (Amendment of Provisions) Act, 2023 framework replacing standard imprisonment with civil monetary penalties (₹10,000–₹15,00,000 plus ₹10,000/day continuing contravention); users should verify current gazette commencement status on India Code.
- **No invented fees or SLAs:** State citizen-complaint fees and response SLAs are explicitly marked `[INCOMPLETE]` where not fixed uniformly by BMWM Rules, 2016.
- **Patient privacy first:** No file/photo uploads accepted; text notes and exports automatically redact patient identifiers and personal contact details.

## Source Maintenance & Update Process
1. Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in`/`.nic.in` `sourceUrl`, `geography`, `ruleVersion`, `tier`, `lastVerifiedAt` (ISO `YYYY-MM-DD`, except `unavailable`), `freshnessState`, and `dataKind`.
2. `evaluateSourceStatus()` automatically promotes any `verified` source older than **180 days** from `GUIDE_METADATA.referenceDate` to `[OUTDATED]`.
3. Never fabricate missing state links, fees, or SLAs: label gaps `[INCOMPLETE]`, diverging portals `[CONFLICT]`, stale snapshots `[OUTDATED]`, and unintegrated live records `[UNAVAILABLE]` (`dataKind: 'illustrative_demo'`).
4. To update a rule or portal link: verify the live official HTTPS page, update `ruleVersion` and `lastVerifiedAt` in `src/features/biomedicalWasteComplaintGuide/catalog.js`, and re-run the verification commands below.
5. Residents can generate a local, unsent JSON correction draft in **7. Report Correction** to attach to a GitHub issue or PR.

## Official Sources Reviewed (`2026-12-29`)
- `https://cpcb.nic.in/uploads/projects/bio-medical-waste/bio-medical_waste_management_rules_2016.pdf` — BMWM Rules, 2016 (Official PDF)
- `https://cpcb.nic.in/` — Central Pollution Control Board (CPCB)
- `https://cpcb.gov.in/` — CPCB Guidelines Portal
- `https://moef.gov.in/` — Ministry of Environment, Forest and Climate Change (MoEF&CC)
- `https://www.indiacode.nic.in/` — India Code (EPA 1986 & Jan Vishwas Act, 2023)
- `https://greentribunal.gov.in/` — National Green Tribunal (NGT)
- `https://pgportal.gov.in/` — CPGRAMS
- `https://rtionline.gov.in/` — RTI Online (Central Authorities)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory
- `https://www.mpcb.gov.in/` — Maharashtra Pollution Control Board (MPCB)
- `https://kspcb.karnataka.gov.in/` — Karnataka State Pollution Control Board (KSPCB)
- `https://www.tnpcb.gov.in/` — Tamil Nadu Pollution Control Board (TNPCB)
- `https://kspcb.kerala.gov.in/` — Kerala State Pollution Control Board (KSPCB)
- `https://gpcb.gujarat.gov.in/` — Gujarat Pollution Control Board (GPCB)
- `https://dpcc.delhi.gov.in/` — Delhi Pollution Control Committee (DPCC — flagged `[OUTDATED]`)
- `https://www.uppcb.up.gov.in/` — Uttar Pradesh Pollution Control Board (UPPCB — flagged `[CONFLICT]`)

## Verification Commands
```bash
npx vitest run src/features/biomedicalWasteComplaintGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/biomedicalWasteComplaintGuide src/learn/routes/biomedical-waste-complaint-compliance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/biomedicalWasteComplaintGuide src/learn/routes/biomedical-waste-complaint-compliance-guide.js
npm run build
```
