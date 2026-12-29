# Disability Certificate and UDID Cross-State Service Navigator (`#7271`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/disability-certificate-udid-cross-state-service-navigator`
  - Route entry: [`src/learn/routes/disability-certificate-udid-cross-state-service-navigator.js`](../src/learn/routes/disability-certificate-udid-cross-state-service-navigator.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` remain untouched).
- **Feature directory:** [`src/features/disabilityUdidNavigator/`](../src/features/disabilityUdidNavigator/)
  - `schema.js` — Strict validators for ISO calendar dates, official source entries, navigator routing inputs, and sanitized gap-report drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for UDID/enrolment/certificate/MRN/OPD/UHID/ABHA IDs, OTPs, IFSC, UPI, and bank account numbers; provides HTTPS-only URL checks and CSV formula-injection escaping.
  - `catalog.js` — Grounded central and state official sources (`dataKind: 'official_reference'`), 10 state/UT medical-board profiles (`MH`, `KA`, `TN`, `KL`, `DL`, `UP`, `GJ`, `RJ`, `OD`, `WB`) plus `OTHER` fallback, central vs. state matrix, document variants (`Form-IV`, `Form-V`, `Form-VI`, `Form-VII` White/Yellow/Blue bands, `Form-VIII`, legacy paper certificate, minor/guardian variant), escalation ladder, and transparent illustrative edge-case records (`conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure logic for source freshness (`>180 days` stale warning, missing/invalid dates, missing HTTPS URL, conflicting/expired/unavailable/unverified statuses), cross-state portability routing (Section 58(3)), Section 59(1) 90-day appeal window calculator, document variant filtering, tailored checklists, privacy-safe plain-text/JSON/CSV exports, and gap-report draft formatting.
  - `storage.js` — Offline-first `localStorage` persistence of non-sensitive preferences and checklist toggles only, with automatic sanitization and in-memory fallback.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and accessibility glossary.
  - `NavigatorPanels.jsx` — Accessible panels for routing/checklists, document variants, central vs. state table, escalation ladder, source freshness register with search/filters, gap-report draft builder, and glossary.
  - `DisabilityUdidNavigator.jsx` — Responsive, keyboard-navigable (roving `tabIndex`, ArrowLeft/ArrowRight/Home/End) main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with 44px minimum touch targets, strong `:focus-visible` outlines, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **No government affiliation:** Civic Help Setu is an independent informational tool not affiliated with DEPwD, Swavlamban, CCPD, or any State Medical Board.
2. **No application submission or outcome guarantees:** This tool never submits applications on a citizen's behalf and never guarantees disability percentages, approvals, or benefit eligibility.
3. **No sensitive personal data collection:** Users are never asked for Aadhaar numbers, UDID card numbers, medical diagnoses, uploaded reports, OTPs, or bank details. Any sensitive pattern typed into the gap-report draft builder is redacted before display or copy.
4. **No invented fees or SLAs:** State-specific hospital/kiosk charges and citizen-charter processing times are explicitly marked *"Not verified — check official state portal"* rather than estimated.
5. **Transparent edge-case records:**
   - `src-state-up` carries `lastVerifiedDate: '2026-04-02'` (`>180 days` before `2026-12-30`) to visibly trigger stale-source warnings in the UI.
   - `src-state-wb` is marked `dataStatus: 'unverified'` with an empty `url` because its direct commissioner HTTPS URL was not independently verified during the `2026-12-30` review.
   - Three `illustrative_edge_case` entries demonstrate how `conflicting`, `expired`, and `unavailable` data are surfaced transparently instead of guessing values.

## Official Sources Reviewed (`2026-12-30`)
- Unique Disability ID (UDID) / Swavlamban Portal: `https://www.swavlambancard.gov.in/`
- Department of Empowerment of Persons with Disabilities (DEPwD): `https://disabilityaffairs.gov.in/`
- Notified Assessment Guidelines (12 March 2024, Gazette 14 March 2024 — `S.O. 1338(E)`): listed under Important Circulars on `https://www.swavlambancard.gov.in/`
- RPwD (Amendment) Rules, 2024 (Forms IV–VIII & White/Yellow/Blue card bands): `https://egazette.gov.in/`
- CCPD Online Case Management Portal: `https://ccpdcourt.gov.in/`
- CCPD General Information: `https://ccpd.nic.in/`
- CPGRAMS Public Grievance Portal: `https://pgportal.gov.in/`
- State/UT Portals: Maharashtra (`sjsa.maharashtra.gov.in`), Karnataka (`scd.karnataka.gov.in`), Tamil Nadu (`www.scd.tn.gov.in`), Kerala (`www.scpwd.kerala.gov.in`), Delhi (`discomm.delhi.gov.in`), Uttar Pradesh (`www.scd.up.gov.in`, flagged stale), Gujarat (`sje.gujarat.gov.in`), Rajasthan (`sje.rajasthan.gov.in`), Odisha (`ssepd.gov.in`), West Bengal (direct commissioner link marked `unverified`).

## Data-Update & Maintenance Process
1. Re-verify official HTTPS links, Gazette notifications, and state medical-board notices every **90–180 days** (update `lastVerifiedDate`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js`).
2. When a link moves, conflicts with central rules, or becomes unreachable, set `dataStatus` to `'stale'`, `'conflicting'`, `'expired'`, `'unavailable'`, or `'unverified'` rather than inventing replacements.
3. Contributors can use Tab 6 (*Report Gap*) to generate a redacted issue description without personal or medical data.
4. Re-run tests, lint, security lint, and production build after every catalog or engine update.

## Verification Commands
```bash
npx vitest run src/features/disabilityUdidNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityUdidNavigator src/learn/routes/disability-certificate-udid-cross-state-service-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disabilityUdidNavigator src/learn/routes/disability-certificate-udid-cross-state-service-navigator.js
npm run build
```
