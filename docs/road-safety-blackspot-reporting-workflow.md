# Road Safety Blackspot Reporting and Engineering Review Workflow (`#7289`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/road-safety-blackspot-reporting-workflow`
  - Registry file: [`src/learn/routes/road-safety-blackspot-reporting-workflow.js`](../src/learn/routes/road-safety-blackspot-reporting-workflow.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/roadSafetyBlackspotWorkflow/`](../src/features/roadSafetyBlackspotWorkflow/)
  - `schema.js` — Strict validators for ISO calendar dates, optional WGS-84 coordinates (with India reference bounds check), official source entries, report inputs, status history events, and correction drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adds redaction for OTPs, vehicle plates, driving licences, IFSC/UPI, house/flat numbers, bank accounts, and FIR/GD/challan/iRAD/eDAR/RTI reference IDs; provides coordinate generalization, HTTPS-only URL checks, and CSV formula-injection neutralization.
  - `catalog.js` — Verified HTTPS official sources already referenced in the repository (`dataKind: 'official_reference'`), 8 state/UT profiles + generic fallback, road classifications, engineering issue taxonomy, 11-stage review status definitions, evidence checklist, escalation ladder, illustrative sample reports, and transparent edge-case examples (`unavailable`, `conflicting`, `expired`).
  - `engine.js` — Pure logic for source freshness (`>180 days` stale detection, missing dates, conflicting/expired/unavailable handling), Haversine geodesic distance, connected-component duplicate clustering (keeping distinct issues and conflicting road owners visible), issue classification, jurisdiction-aware authority routing, auditable status transitions, privacy-safe manual draft generation, and redacted JSON/CSV exports.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save redaction and safe in-memory fallback.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and plain-language glossary.
  - `MapCapturePanel.jsx` — Offline, keyboard-accessible SVG schematic coordinate grid (arrow keys move pin, Escape clears, national vs. corridor zoom, zero third-party map tiles) paired with the local observation form and evidence/privacy checklist.
  - `WorkflowPanels.jsx` — Accessible panels for Authority Routing & Escalation, Duplicate Clustering Explorer, Status History & Manual Filing Draft/Export, Official Sources Freshness Directory, Data Gap / Correction Draft Builder, and Plain-Language Glossary.
  - `RoadSafetyBlackspotWorkflow.jsx` — Responsive, keyboard-accessible main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px minimum touch targets, non-color-only markers and badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with MoRTH, NHAI, State PWDs, Traffic Police, or any municipal body. Nothing entered here is submitted to any government portal, and no outcome is guaranteed.
2. **Citizen observations vs. official blackspots:** Reports and duplicate clusters generated in this workspace are citizen observations only. Official blackspot declarations rely on verified multi-year police/crash data criteria published by MoRTH or the State government.
3. **Offline schematic grid, no third-party tracking:** Location capture uses an offline SVG WGS-84 schematic grid (not a statutory boundary map) so no user location or IP is sent to external map-tile providers. Coordinates can be generalized (`~110m` grid) to protect residential privacy.
4. **No invented fees, deadlines, or state portals:** Where a fee, SLA, or state/municipal portal URL is not verified in this snapshot, it is explicitly marked *"Not verified"* or *"Link unavailable"* rather than estimated or guessed.
5. **Transparent edge cases:** `src-edge-unavailable-ulb`, `src-edge-conflicting-junction`, and `src-edge-expired-circular` are marked `dataKind: 'illustrative_edge_case'` to show how missing, conflicting, and expired records are surfaced. `src-up-pwd` carries `lastVerifiedDate: '2026-03-10'` to visibly demonstrate `>180 days` stale detection relative to `2026-12-29`.
6. **Illustrative sample reports:** Four read-only sample reports (`sample-bs-001`–`sample-bs-004`) demonstrate 150m clustering with ownership conflict, school-zone official inspection logging, and missing-GPS manual fallback. Users can toggle them off at any time.

## Data Update & Maintenance Process
- Review official URLs, authority routing notes, and MoRTH/state circulars every **90–180 days** (update `lastVerifiedDate`, `dataStatus`, and `WORKFLOW_META.ruleVersion` in `catalog.js`).
- When a portal moves, expires, or conflicts across agencies, update `dataStatus` to `'stale'`, `'expired'`, `'conflicting'`, or `'unavailable'` instead of silently deleting caveats or guessing URLs.
- Contributors can use the **Report Data Gap** tab to generate a sanitized issue draft with zero personal data.
- Re-run tests, lint, security lint, and production build after any catalog or rule change.

## Official Sources Reviewed (`2026-12-29`)
- MoRTH: `https://morth.nic.in/`
- MoRTH Road Accidents in India: `https://morth.nic.in/road-accident-in-india`
- NHAI: `https://nhai.gov.in/`
- Parivahan Sewa: `https://parivahan.gov.in/`
- PMGSY OMMAS: `https://omms.nic.in/`
- India Code: `https://indiacode.gov.in/`
- CPWD Works Manual: `https://cpwd.gov.in/Publications/WorksManual`
- CPGRAMS: `https://pgportal.gov.in/`
- RTI Online: `https://rtionline.gov.in/`
- State/City Portals: Maharashtra PWD (`pwd.maharashtra.gov.in`), Maharashtra MVD (`transport.maharashtra.gov.in`), Mumbai Traffic Police (`trafficpolicemumbai.maharashtra.gov.in`), Delhi PWD (`pwd.delhi.gov.in`), Delhi Traffic Police (`delhitrafficpolice.nic.in`), Karnataka PWD (`kpwd.karnataka.gov.in`), Tamil Nadu STA (`tnsta.gov.in`), Greater Chennai Traffic Police (`chennaitrafficpolice.tn.gov.in`), UP PWD (`uppwd.gov.in`, flagged stale), Himachal Pradesh PWD (`hppwd.hp.gov.in`), Uttarakhand PWD (`pwd.uk.gov.in`), West Bengal Transport (`transport.wb.gov.in`).

## Verification Commands
```bash
npx vitest run src/features/roadSafetyBlackspotWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/roadSafetyBlackspotWorkflow src/learn/routes/road-safety-blackspot-reporting-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/roadSafetyBlackspotWorkflow src/learn/routes/road-safety-blackspot-reporting-workflow.js
npm run build
```
