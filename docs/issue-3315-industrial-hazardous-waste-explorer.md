# Industrial Hazardous-Waste Authorization and Annual-Return Disclosure Explorer (`#3315`)

- **Issue**: `#3315` — `[NSOC26][level2][feature] Industrial Hazardous-Waste Authorization and Annual-Return Disclosure Explorer`
- **Route**: `/learn/industrial-hazardous-waste-explorer`
- **Route Module**: `src/learn/routes/industrial-hazardous-waste-explorer.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*`)
- **Feature Directory**: `src/features/hazardousWasteDisclosureExplorer/`

## Acceptance Criteria Mapping

1. **Official Rules & Terminology (`catalog.js`, `HazardousWasteDisclosureExplorer.jsx`)**:
   - Explains authorization categories and statutory terminology under the **Hazardous and Other Wastes (Management and Transboundary Movement) Rules, 2016** (Environment (Protection) Act, 1986):
     - `Rule 6` (`Form 1` application -> `Form 2` Certificate of Authorization, up to 5 years)
     - `Rule 7` (suspension/cancellation), `Rule 8` (90-day on-site storage cap / 180-day SPCB extension)
     - `Rule 9` (utilization under CPCB SOPs or trial-run approval), `Rule 16` (Common/Captive TSDFs)
     - `Rules 12–15` & `Schedule III` (transboundary import/export oversight)
     - `Rule 19` (`Form 10` 7-copy colour-coded manifest), `Rule 20` (`Form 3` internal register & `Form 4` Annual Return covering `1 April – 31 March`, due `30th June`)
     - `Schedules I, II, III & VII` and the distinction between Water/Air **Consent to Operate (CTO)** and HOWM **Form 2 Authorisation**.

2. **Public Records with Source Dates & Jurisdiction Filters (`catalog.js`, `explorerEngine.js`)**:
   - Filters across 8 regulatory jurisdictions (Central CPCB/MoEF&CC, Maharashtra MPCB, Gujarat GPCB, Tamil Nadu TNPCB, Karnataka KSPCB, Delhi DPCC, Uttar Pradesh UPPCB, and Other State/UT SPCB fallback), authorization categories, disclosure statuses, source freshness (`fresh` ≤90d, `aging` 91–180d, `stale` >180d, `unverified`), record origin, and search text.
   - Strictly separates **Official Portal Reference** entries (`isIllustrativeDemo: false`, verified HTTPS `.gov.in`/`.nic.in` links, unverified facility fields left `null`) from clearly labelled **Illustrative Workflow Demo** records (`isIllustrativeDemo: true`).

3. **Distinguishing Disclosed Records from Actual On-Site Compliance (`catalog.js`, `HazardousWasteDisclosureExplorer.jsx`)**:
   - Persistent guardrail banner, side-by-side per-record comparison (*What the Disclosed Record Shows* vs. *What Remains Unverified On-Site*), full compliance-boundary matrix, emergency `112` callout, and local-only verification checklist with neutral enquiry export.

4. **Correction / Reporting Route (`privacy.js`, `explorerEngine.js`, `storage.js`)**:
   - Dedicated tab + per-record prefill button for reporting broken PDF links, superseded Form 2 records, Form 2 vs. Form 4 quantity discrepancies, missing entries, same-name identity mixups, or CTO/HW confusion.
   - Blocks PII, facility security details, unsafe non-HTTPS/unlisted URLs, and unverified accusations; stores drafts locally only (`localStorage` with in-memory fallback); routes to the jurisdictional SPCB/PCC, CPCB, or RTI Act 2005 PIO; and generates downloadable plain-text requests and CWE-1236-safe CSV exports.

## Verification

```bash
npx vitest run src/features/hazardousWasteDisclosureExplorer/ src/learn/LearnRoutes.test.jsx
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
