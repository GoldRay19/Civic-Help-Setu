# Groundwater Extraction Permission and Borewell Compliance Guide (`#6876`)

## Route & Conflict-Free Architecture
- **Auto-discovered Learn route:** `/learn/groundwater-extraction-permission-compliance-guide`
  - Registry file: [`src/learn/routes/groundwater-extraction-permission-compliance-guide.js`](../src/learn/routes/groundwater-extraction-permission-compliance-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, and existing groundwater modules untouched).
- **Relation to existing groundwater routes:**
  - Complements without modifying `/groundwater-compliance` / `/borewell-compliance` (`#3839`), `/learn/groundwater-borewell-permission-navigator` (`#3141`), and `issue3314GroundwaterContaminationReportService` (`#3314`).
- **Feature directory:** [`src/features/groundwaterExtractionComplianceGuide/`](../src/features/groundwaterExtractionComplianceGuide/)
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adds groundwater-specific redaction (OTP/PIN, rig/vehicle plates, IFSC/UPI/bank accounts, survey/khasra/plot/house numbers, NOC/CGWA/KGWA/RIG/RTI reference IDs, GPS coordinate pairs, standalone 8+ digit numbers), HTTPS `.gov.in` / `.nic.in` validation, CSV formula-injection neutralization, and strict allow-listed `buildPublicSourceCorrectionPayload()`.
  - `catalog.js` — Verified official central, state, district, and local-body sources (`dataKind: 'official_reference'`), 9 state/UT jurisdiction profiles plus `other_unlisted` fallback, district/local-body overrides (`Chennai` / CMWSSB, `Bengaluru Urban`, `Pune`), document checklist items, 6 process stages, 9 status explanations, 5-level escalation ladder, glossary, and explicit illustrative edge cases (`unavailable`, `incomplete`).
  - `engine.js` — Pure deterministic functions for strict ISO date parsing, freshness status (`current`, `aging`, `stale`, `expired`, `conflicting`, `unavailable`, `incomplete`), decision validation, 4-tier authority routing, checklist generation, source filtering, JSON draft export/import (16 KB max, schema version check, revision-change reset), omitted-notes plain-text summary, and neutralized CSV export.
  - `storage.js` — Session-only by default (`zero` writes). Opt-in `localStorage` persistence under `chs.groundwaterGuide6876.v1` with pre-save redaction and graceful SSR/quota/error fallbacks.
  - `translations.js` — Bilingual (`en` / `hi`) UI copy preserving official statutory names and URLs verbatim.
  - `GuidePanels.jsx` — Accessible panels for Jurisdiction & Decision Path, Document Preparation, Process Stages & Statuses, Borewell Safety & Escalation, Official Sources Directory, Report Gap/Error, and point-of-use `SourceProvenanceBar`.
  - `GroundwaterExtractionComplianceGuide.jsx` — Responsive keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with 44px touch targets, `:focus-visible`, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Data Flow & Privacy Boundary
1. **Default session-only flow:** All selections, checklist states, case labels, and private notes live strictly in React component state. Nothing is written to `localStorage`, cookies, or any backend server.
2. **Opt-in local draft storage:** Only when the user checks *"Save non-sensitive draft on this device"* is a redacted schema-1 draft written to `localStorage` (`chs.groundwaterGuide6876.v1`). Unchecking or clicking *"Clear draft & reset"* deletes it immediately.
3. **Downloads & imports:**
   - `.json` draft exports are redacted, unencrypted private drafts (16 KB limit on restore; restoring an older `guideVersion` resets completed checklist items so rules are re-verified).
   - `.txt` summaries and `.csv` checklists intentionally omit `caseLabel` and `privateNote`.
4. **Public correction payloads (no silent uploads):** Tab 6 builds a strictly allow-listed JSON payload containing only `{ schemaVersion, visibility, recordId, ruleVersion, geography, issueType, sanitizedSummary, sourceUrlChecked, reportedOn, privacyNote }`. Private notes, case labels, checklist progress, owner identity, and exact coordinates cannot enter public output.
5. **No geolocation or unsafe DOM:** Never invokes `navigator.geolocation`, `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, or `eval`.

## Official Sources & Maintenance Cadence
Review every **90–180 days** (freshness thresholds: `aging` after `90` days, `stale` after `180` days, `expired` when `validTo` is past) relative to `GUIDE_META.lastReviewedDate` (`2026-12-29`):

- **Central:** CGWA Bhu-Neer (`https://cgwa-bhuneer.mowr.gov.in/`), Gazette S.O. 3289(E) (`https://egazette.gov.in/`, flagged `conflicting` to read with S.O. 1509(E)), Amendment S.O. 1509(E) (`https://cgwb.gov.in/cgwbpnm/public/uploads/documents/168682522245941330file.pdf`), CGWB (`https://cgwb.gov.in/`), India-WRIS (`https://indiawris.gov.in/`), NWIC (`https://nwic.gov.in/`), Supreme Court WP(C) 36/2009 Safety Orders (via `https://cgwb.gov.in/`), CPGRAMS (`https://pgportal.gov.in/`), NGT (`https://greentribunal.gov.in/`).
- **State / District / Local Body:** KGWA Antharjala (`https://antharjala.karnataka.gov.in/`), Maharashtra GSDA (`https://gsda.maharashtra.gov.in/`, flagged `conflicting` with CGWA overlap), UPGWD (`https://upgwd.gov.in/`), Delhi Jal Board (`https://delhijalboard.delhi.gov.in/`), Chennai Metrowater CMWSSB (`https://cmwssb.tn.gov.in/`), Chennai Collectorate (`https://chennai.nic.in/`), Telangana TGRAC (`https://tgrac.cgg.gov.in/`), Kerala GWD (`https://groundwater.kerala.gov.in/`), Gujarat NWRWS (`https://guj-nwrws.gujarat.gov.in/`, intentionally retained at `2026-04-12` to demonstrate `stale` warning).
- **Illustrative edge cases:** `src-rj-legacy-unavailable` (`unavailable`, expired `2026-06-30`, routes to NWIC fallback) and `src-incomplete-local-byelaw` (`incomplete`, missing authority/version/date, routes to CGWB fallback).

When maintaining `catalog.js`:
1. Keep `id` values stable and restrict live URLs strictly to HTTPS `.gov.in` / `.nic.in` domains.
2. Bump `GUIDE_META.guideVersion` when rules, exemptions, or notice versions change so restored drafts reset completed checkboxes.
3. Mark broken, superseded, or conflicting entries explicitly (`unavailable`, `conflicting`, `incomplete`) rather than deleting caveats or guessing replacement URLs.

## How Users Report Incorrect Information
1. Open **Tab 6 · Report Gap / Error** (`/learn/groundwater-extraction-permission-compliance-guide`).
2. Select the affected source record, choose the discrepancy type, optionally provide a checked HTTPS official URL, and enter a brief factual description without personal identifiers.
3. Review any privacy-shield redaction alerts and click **Generate sanitized correction report**.
4. Copy the generated JSON payload and open an issue using the repository's Incorrect Information template (or submit a PR updating `catalog.js` with source verification dates).

## Assumptions, Limitations & Scope
- Information and navigation aid only — not a government service, application portal, legal determination, emergency dispatch system, or guarantee of eligibility/outcome.
- Fees, processing timelines (SLAs), and exemptions are never invented or estimated; users are routed to official calculators and portals.
- Unlisted states/districts never inherit rules from another jurisdiction.

## Verification Commands
```bash
npx vitest run src/features/groundwaterExtractionComplianceGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/groundwaterExtractionComplianceGuide src/learn/routes/groundwater-extraction-permission-compliance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/groundwaterExtractionComplianceGuide src/learn/routes/groundwater-extraction-permission-compliance-guide.js
npm run build
```
