# State Irrigation Canal Rotation Schedule & Tail-End Water Access Monitor (`#6447`)

- **Issue:** `#6447` — `[NSOC26][level3][feature] State Irrigation Canal Rotation Schedule and Tail-End Water Access Monitor`
- **Route:** `/learn/canal-rotation-tail-end-water-access-monitor` (auto-discovered via [`src/learn/routes/canal-rotation-tail-end-water-access-monitor.js`](../src/learn/routes/canal-rotation-tail-end-water-access-monitor.js); zero edits to existing files)
- **Feature Module:** [`src/features/canalRotationTailEndMonitor/`](../src/features/canalRotationTailEndMonitor/)
- **Schema Version:** `1.0.0`
- **Reference Verification Date:** `2026-12-29`

## Purpose & Scope

This module provides a responsive, accessible, plain-language information hub for:

1. **Published canal rotation schedules** — seasonal (`Kharif`, `Rabi`, `Summer / Zaid`) and command-area filters across state, district, department, and reach position (`head`, `middle`, `tail`), highlighting tail-end turn windows and withholding unconfirmed timings when backing sources are conflicting or unavailable.
2. **Outlet-level notices & revision history** — active advisories alongside `superseded`, `archived`, and `withdrawn` notices, with expandable revision chains showing exactly what replaced earlier notices.
3. **Maintenance closures** — scheduled, ongoing, completed, and postponed desilting, lining-repair, gate-overhaul, emergency-breach, and reservoir-curtailment windows with affected reaches and contingency notes.
4. **Tail-end supply complaint preparation (local only)** — required steps & documents checklist, validated browser-local complaint log with duplicate detection, automatic PII redaction and receipt reference masking, synthetic non-PII sample loader, and JSON / formula-safe CSV / Markdown preparation-sheet exports.
5. **Irrigation authority escalation routes** — dynamic 5-tier escalation ladder (`Outlet/WUA → Section/SDO → Executive Engineer → Circle/CADA → State Grievance Portal / CPGRAMS`) across 15 states/UTs plus an explicit `other_state_ut` fallback.
6. **Official source audit & glossary** — complete dated registry of official `.gov.in` / `.nic.in` sources with freshness status (`fresh`, `review_due_soon`, `stale`, `conflicting`, `unavailable`, `missing_date`) and plain-language explanations of irrigation terms.

## Explicit Non-Goals & Safeguards

- Does **not** submit complaints, applications, or RTI requests to any government department or portal.
- Does **not** verify legal water entitlement, parcel eligibility, or technical adequacy.
- Does **not** guarantee canal water delivery or claim live telemetry connections.
- Contains **zero real personal data** — all sample schedules, outlet notices, closures, and complaint drafts are labelled illustrative/synthetic non-PII records.

## Complementary Relationship to Existing Modules

Zero existing files were modified:
- `/irrigation-canal` (`#4343`): full-stack grievance evidence workspace with backend API handlers, reviewer queue, and authenticated drafts.
- `/learn/irrigation-command-area-beneficiary-notice-explorer` (`#5610`): command-area map-layer reconciliation explorer (CCA hectares, notified village counts, SHA-256 document version ingestion).
- `/learn/canal-rotation-tail-end-water-access-monitor` (`#6447`): standalone transparent public hub focused on seasonal rotation schedules, outlet notice history, maintenance closures, privacy-safe tail-end complaint prep, and multi-state authority escalation.

## Files Added (14 New Files, 0 Modified)

- `src/learn/routes/canal-rotation-tail-end-water-access-monitor.js`
- `src/features/canalRotationTailEndMonitor/schema.js`
- `src/features/canalRotationTailEndMonitor/privacy.js`
- `src/features/canalRotationTailEndMonitor/catalog.js`
- `src/features/canalRotationTailEndMonitor/engine.js`
- `src/features/canalRotationTailEndMonitor/storage.js`
- `src/features/canalRotationTailEndMonitor/MonitorPanels.jsx`
- `src/features/canalRotationTailEndMonitor/CanalRotationTailEndMonitor.jsx`
- `src/features/canalRotationTailEndMonitor/workspace.css`
- `src/features/canalRotationTailEndMonitor/schemaAndPrivacy.test.js`
- `src/features/canalRotationTailEndMonitor/engine.test.js`
- `src/features/canalRotationTailEndMonitor/CanalRotationTailEndMonitor.test.jsx`
- `src/features/canalRotationTailEndMonitor/CanalRotationTailEndMonitor.ssr.test.jsx`
- `docs/issue-6447-canal-rotation-tail-end-water-access-monitor.md`

## Official Sources & Freshness Policy (`2026-12-29`)

Clickable links enforce HTTPS against `.gov.in`, `.nic.in`, and `.res.in` domains (`isSafeOfficialGovUrl`). Unreachable or unconfirmed HTTPS domains have clickable links withheld (`dataStatus: 'unavailable'`) and route users to national fallbacks (`https://nwdp.nwic.gov.in/`, `https://pgportal.gov.in/`) and local offices.

| Scope | Portal / Source | URL | Status (`2026-12-29`) |
| --- | --- | --- | --- |
| Central | Ministry of Jal Shakti | `https://jalshakti.gov.in/` | Recently verified (`2026-12-20`) |
| Central | Central Water Commission (CWC) | `https://cwc.gov.in/` | Recently verified (`2026-12-18`) |
| Central | India-WRIS | `https://india-wris.gov.in/` | Recently verified (`2026-12-15`) |
| Central | National Water Data Portal (NWIC) | `https://nwdp.nwic.gov.in/` | Recently verified (`2026-12-12`) |
| Central | CPGRAMS | `https://pgportal.gov.in/` | Recently verified (`2026-12-22`) |
| Maharashtra | WRD & Aaple Sarkar | `https://wrd.maharashtra.gov.in/`, `https://aaplesarkar.mahaonline.gov.in/` | Recently verified |
| Karnataka | WRD & Belagavi NIC | `https://waterresources.karnataka.gov.in/`, `https://belagavi.nic.in/` | Fresh / Review due soon (`2026-10-18`) |
| Tamil Nadu | WRD & Erode NIC | `https://www.wrd.tn.gov.in/`, `https://erode.nic.in/` | Recently verified |
| Uttar Pradesh | UP Irrigation & Jansunwai | `https://idup.gov.in/`, `https://jansunwai.up.nic.in/` | Stale (`2026-08-20`) / Fresh |
| Punjab | Punjab DoWR & conflict pair fixture | `https://irrigation.punjab.gov.in/`, `https://pwrd.gov.in/` | Fresh / Conflicting fixture |
| Haryana | Haryana SWIC | `https://swic.hid.gov.in/` | Recently verified (`2026-12-10`) |
| Gujarat | NWRWS Department | `https://guj-nwrws.gujarat.gov.in/` | Recently verified (`2026-12-19`) |
| Telangana | I&CADD | `https://irrigation.telangana.gov.in/` | Recently verified (`2026-12-15`) |
| Andhra Pradesh | AP WRD | `https://irrigation.ap.gov.in/wrd/` | Recently verified (`2026-12-14`) |
| Bihar | Bihar WRD | `https://wrd.bihar.gov.in/` | Recently verified (`2026-12-08`) |
| Odisha | Odisha DoWR & Sambalpur District | `https://dowr.odisha.gov.in/`, `https://sambalpur.odisha.gov.in/` | Fresh / Review due soon (`2026-10-12`) |
| West Bengal | Irrigation & Waterways Dept | `https://www.wbiwd.gov.in/` | Recently verified (`2026-12-12`) |
| NCT Delhi | Irrigation & Flood Control Dept | `https://irrigation.delhi.gov.in/` | Recently verified (`2026-12-11`) |
| Rajasthan | WRD (`waterresources.rajasthan.gov.in`) | Link withheld | Unavailable (HTTPS pending; NWDP/CPGRAMS fallback) |
| Madhya Pradesh | WRD (`mpwrd.gov.in`) | Link withheld | Unavailable + missing date (NWDP/CPGRAMS fallback) |

## Verification Commands

```bash
npx vitest run src/features/canalRotationTailEndMonitor src/learn/LearnRoutes.test.jsx
npx eslint src/features/canalRotationTailEndMonitor src/learn/routes/canal-rotation-tail-end-water-access-monitor.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/canalRotationTailEndMonitor src/learn/routes/canal-rotation-tail-end-water-access-monitor.js
npm run build
```
