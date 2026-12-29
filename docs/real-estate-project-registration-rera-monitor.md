# Real Estate Project Registration and Quarterly Disclosure Monitor (`#7311`)

## Overview & Relation to Existing Work
- **Auto-discovered route:** `/learn/real-estate-project-registration-rera-monitor`
  - Registry file: [`src/learn/routes/real-estate-project-registration-rera-monitor.js`](../src/learn/routes/real-estate-project-registration-rera-monitor.js) (loaded automatically by `src/learn/LearnRoutes.jsx`, avoiding edits to `src/App.jsx`, `Navbar.jsx`, or `Services.jsx`).
- **Companion scope:** Distinct from existing `/rera-dispute-workspace` (interest calculators & petition drafting) and `/learn/rera-quarterly-disclosure-workbench` (`#6129`, quarter-over-quarter fixture diffing). This guide focuses on end-to-end **registration checks, Sec. 3(2) exemption scoping, missing-data vs. non-compliance classification, multi-state registry routing, completion updates, escalation ladder, and source-freshness auditing**.

## Feature Module Structure
Located in [`src/features/realEstateReraMonitor/`](../src/features/realEstateReraMonitor/):
- `schema.js` — Strict ISO calendar date validation, source record validation, disclosure classifier input checks, follow-up entry validation, and correction-draft validation.
- `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, plus redaction for OTP/PIN, IFSC, UPI, bank/escrow account numbers, flat/unit numbers, and RERA/complaint/RTI IDs; HTTPS-only URL checks; CSV formula-injection escaping.
- `catalog.js` — Official statutory and state RERA portal references (`dataKind: 'official_reference'`), 13 state/UT registry profiles + generic fallback, Sec. 3(2)(a) baseline notes, QPR inspection items, evidence checklist, escalation ladder (Sec. 31 / 71 / 40 / 44 / 58), and transparent edge-case entries (`unavailable` legacy URL and `conflicting` disclosure example).
- `engine.js` — Pure logic for source freshness (`>180 days` stale detection, expiry, missing metadata, invalid URL), state-aware routing (including Haryana Gurugram vs. Panchkula dual-bench split and Kerala/Karnataka `K-RERA` disambiguation), `classifyDisclosureStatus()` (strictly separating missing/outage/grace-window/conflicting data from legal non-compliance), redacted complaint-prep drafts, JSON/CSV exports, and sanitized correction drafts.
- `storage.js` — Offline-first `localStorage` persistence (`chs_rera_project_monitor_v1`) with automatic pre-save redaction and safe in-memory fallback.
- `translations.js` — Bilingual UI copy (`en`, `hi`) and plain-language RERA glossary.
- `MonitorPanels.jsx` — Accessible panels for missing-vs-non-compliance classification, evidence checklist & draft builder, local follow-up log, escalation ladder, official sources directory, gap reporting, and glossary.
- `RealEstateReraMonitor.jsx` — Responsive, keyboard-navigable workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
- `workspace.css` — Mobile-first styles with `:focus-visible`, 44px touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu has no government affiliation, submits no complaints, and guarantees no legal outcomes.
2. **No live registry integration:** This tool does not connect to live State RERA APIs or display live project status. Users must verify live records, orders, and fees directly on the official portal.
3. **Missing data ≠ non-compliance:** Portal downtime, blank fields inside filing grace windows, search aliases, and potential Sec. 3(2) exemptions are never reported as confirmed non-compliance. Only a verified official Authority order establishes a legal violation.
4. **No invented fees or SLAs:** State-specific complaint fees, QPR filing cut-off days, and hearing timelines are explicitly marked *"Not verified — check official portal"* rather than estimated.
5. **Dual-authority and legacy URL handling:**
   - Haryana splits jurisdiction between HRERA Gurugram and HRERA Panchkula.
   - `maharera.maharashtra.gov.in` is the primary MahaRERA portal; `maharera.mahaonline.gov.in` is retained strictly as an `illustrative_edge_case` (`unavailable` legacy reference).
   - `src-pbrera` carries `lastVerifiedDate: '2026-03-15'` to visibly demonstrate the `>180 days` stale warning relative to `2026-12-29`.
6. **Data minimization:** Sensitive personal details (emails, phones, PAN, Aadhaar, bank/escrow numbers, IFSC, UPI, OTPs, unit numbers, and RERA registration IDs) are redacted automatically before local persistence or export.

## Update & Maintenance Process
1. Review official portal URLs, state rules, QPR cut-offs, and fee schedules every **90–180 days**.
2. Update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `src/features/realEstateReraMonitor/catalog.js` after manual verification.
3. Mark broken, legacy, or disputed links as `'unavailable'`, `'stale'`, `'expired'`, or `'conflicting'` rather than deleting caveats or guessing URLs.
4. Contributors can use **Tab 7 (Report Gap)** to generate a sanitized issue description without personal data.
5. Re-run tests, ESLint, security lint, and production build after any catalog or engine change.

## Official Sources Reviewed (`2026-12-29`)
- India Code (RERA Act, 2016): `https://www.indiacode.nic.in/`
- MahaRERA (Maharashtra): `https://maharera.maharashtra.gov.in/` (legacy `maharera.mahaonline.gov.in` flagged unavailable)
- MahaREAT (Maharashtra Appellate Tribunal): `https://mahareat.maharashtra.gov.in/`
- UP RERA (Uttar Pradesh): `https://www.up-rera.in/`
- K-RERA (Karnataka): `https://rera.karnataka.gov.in/`
- RERA Delhi: `https://rera.delhi.gov.in/`
- GujRERA (Gujarat): `https://gujrera.gujarat.gov.in/`
- HRERA (Haryana — Gurugram & Panchkula): `https://haryanarera.gov.in/`
- TNRERA (Tamil Nadu & A&N Islands): `https://rera.tn.gov.in/`
- Raj-RERA (Rajasthan): `https://rera.rajasthan.gov.in/`
- K-RERA (Kerala): `https://rera.kerala.gov.in/`
- WBRERA (West Bengal): `https://rera.wb.gov.in/`
- MP RERA (Madhya Pradesh): `https://www.mprera.gov.in/`
- TG RERA (Telangana): `https://rera.telangana.gov.in/`
- PBRERA (Punjab — flagged stale): `https://rera.punjab.gov.in/`
- National Portal of India (fallback directory): `https://services.india.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/realEstateReraMonitor src/learn/LearnRoutes.test.jsx
npx eslint src/features/realEstateReraMonitor src/learn/routes/real-estate-project-registration-rera-monitor.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/realEstateReraMonitor src/learn/routes/real-estate-project-registration-rera-monitor.js
npm run build
```
