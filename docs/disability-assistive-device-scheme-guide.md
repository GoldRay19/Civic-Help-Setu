# Disability Assistive Device Scheme Assessment and Distribution Guide (`#7294`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/disability-assistive-device-scheme-guide`
  - Registry file: [`src/learn/routes/disability-assistive-device-scheme-guide.js`](../src/learn/routes/disability-assistive-device-scheme-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`; shared files such as `src/App.jsx`, `Navbar.jsx`, and `Services.jsx` are untouched).
- **Feature directory:** [`src/features/disabilityAssistiveDeviceSchemeGuide/`](../src/features/disabilityAssistiveDeviceSchemeGuide/)
  - `schema.js` — Strict validators for ISO dates, HTTPS-only official URLs, source records, administrative eligibility inputs, follow-up entries, and maintainer drafts.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra redaction for UDID card numbers, OTPs, IFSC/UPI, bank accounts, addresses, dates of birth, and ADIP/ALIMCO/DDRC/ticket reference numbers; also provides CSV formula-injection neutralization.
  - `catalog.js` — Official source registry (`dataKind: 'official_reference'` vs `'illustrative_edge_case'`), jurisdiction profiles (Tamil Nadu, Maharashtra, Karnataka, Kerala, Delhi NCT, Uttar Pradesh [stale], generic fallback for other Indian states/UTs, Outside India guard), non-medical device categories, authorised channels, evidence checklist, escalation ladder, and maintenance governance checklist.
  - `engine.js` — Pure logic for source freshness/expiry audits (`expired`, `stale >180 days`, `conflicting`, `unavailable`, `incomplete`), jurisdiction routing, administrative eligibility branching (strictly non-medical, separate from clinical assessment), repeat-issue interval logic (3-year standard / 1-year under age 12), privacy-safe JSON/CSV/TXT exports, and sanitized Markdown maintenance patch generation.
  - `storage.js` — Offline-first `localStorage` persistence with automatic pre-save PII redaction and in-memory fallback.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary.
  - `GuidePanels.jsx` — Accessible panels for Discovery/Routing, Scheme vs Clinical Pre-Check, Authorised Channels & Checklist, Repair & Local Follow-Up, Official Sources & Glossary, and Administrator / Content Maintenance Console.
  - `DisabilityAssistiveDeviceSchemeGuide.jsx` — Main responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles with 44px minimum touch targets, `:focus-visible`, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with DEPwD, ALIMCO, MoSJE, CCPD, or any state government. Nothing entered here is transmitted to any government portal.
2. **Non-medical boundary:** Administrative scheme rules (disability benchmark ≥40%, UDID, monthly family income slab, age/repeat interval) are kept strictly separate from clinical/functional assessment. No medical diagnosis, device prescription, or brand recommendation is generated.
3. **No live portal status:** Camp calendars, device stock, wait times, and application statuses are not integrated live.
4. **ADIP continuation status transparency:** Published ADIP 15th Finance Commission continuation cycle ended `2026-03-31`. Relative to `2026-12-29`, `src-depwd-adip`, `src-adip-guidelines-2024`, and `src-rvy-info` are explicitly surfaced as `expired` (*Continuation review due*) until maintainers verify the active FY 2026–27 circular.
5. **No invented fees, deadlines, or local office contacts:** Unverified fees, state limits, or district DDRC phone numbers are marked missing/unverified rather than estimated.
6. **Illustrative edge-case records:** `src-legacy-adip-php` (`unavailable`), `src-conflict-repeat-rule` (`conflicting`), and `src-incomplete-ddrc-local` (`incomplete`) visibly demonstrate transparent gap/conflict handling. `src-up-legacy-circular` is dated `2026-03-10` to trigger the `>180 days` stale warning.
7. **Privacy-by-design:** No Aadhaar, UDID numbers, phone numbers, home addresses, bank details, or medical records are requested. Detected sensitive patterns are redacted client-side before local storage or export.

## Content-Update & Administrator Maintenance Process
1. Open Tab **6. Admin / Maintenance** to inspect the audit summary counts and the **Needs Review** queue (`expired`, `stale`, `conflicting`, `unavailable`, `incomplete`).
2. Re-verify every rule, fee cap, continuation circular, and portal URL on an official `.gov.in`, `.nic.in`, or `alimco.in` HTTPS domain every **90–180 days**.
3. Use the validated **Source-Update / Correction Draft** builder in Tab 6 to record the target source ID, jurisdiction, issuing authority, proposed status, HTTPS URL, verification date, optional effective period end date, and plain-language summary.
4. Export the sanitized Markdown patch (`source-maintenance-draft.md`), double-check that it contains zero personal data, and submit a repository pull request updating `catalog.js` and `GUIDE_META.ruleVersion`.
5. Never delete caveats silently; mark moved/broken links as `unavailable` and disagreeing notices as `conflicting`.

## Official Sources Reviewed (`2026-12-29`)
- DEPwD — ADIP Overview: `https://depwd.gov.in/en/adip/` (marked `expired` — cycle ended `2026-03-31`)
- ARJUN Portal (ADIP & RVY): `https://adip.depwd.gov.in/`
- ADIP Revised Guidelines PDF (April 2024): `https://adip.depwd.gov.in/files/ADIP_English.pdf` (marked `expired` — cycle ended `2026-03-31`)
- UDID (Swavlamban Card) Portal: `https://www.swavlambancard.gov.in/`
- ALIMCO & Service Centres: `https://alimco.in/`, `https://alimco.in/ALIMCOCenters`
- DEPwD DDRCs & National Institutes: `https://depwd.gov.in/en/district-disability-rehabilitation-centres-ddrcs/`, `https://depwd.gov.in/`
- CCPD & CPGRAMS: `https://ccdisabilities.nic.in/`, `https://pgportal.gov.in/`
- myScheme Discovery: `https://www.myscheme.gov.in/`
- State Portals: Tamil Nadu (`scd.tn.gov.in`), Maharashtra (`sjsa.maharashtra.gov.in`), Karnataka (`sevasindhu.karnataka.gov.in`), Kerala (`suneethi.sjd.kerala.gov.in`), Delhi (`edistrict.delhigovt.nic.in`), Uttar Pradesh (`divyangjanup.upsdc.gov.in`, marked `stale`).

## Verification Commands
```bash
npx vitest run src/features/disabilityAssistiveDeviceSchemeGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/disabilityAssistiveDeviceSchemeGuide src/learn/routes/disability-assistive-device-scheme-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disabilityAssistiveDeviceSchemeGuide src/learn/routes/disability-assistive-device-scheme-guide.js
npm run build
```
