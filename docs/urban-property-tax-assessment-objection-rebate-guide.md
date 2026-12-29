# Urban Property Tax Assessment Objection and Rebate Guide (`#7277`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/urban-property-tax-assessment-objection-rebate-guide`
  - Registry file: [`src/learn/routes/urban-property-tax-assessment-objection-rebate-guide.js`](../src/learn/routes/urban-property-tax-assessment-objection-rebate-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, and other shared files untouched).
- **Feature directory:** [`src/features/urbanPropertyTaxAssessmentObjectionGuide/`](../src/features/urbanPropertyTaxAssessmentObjectionGuide/)
  - `schema.js` — Strict validators for ISO calendar dates, HTTPS URLs, official source entries, assessment calculation inputs, category corrections, payment reconciliation entries, and source-correction reports.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`, adds extra redaction for property/payment identifiers (`PID`, `UPIC`, `PTIN`, `SAS`, `CHALLAN`, `UTR`, `RRN`, `DEED`, `MUT`), IFSC, UPI, bank accounts, OTPs, and house/flat numbers; provides `detectSensitiveData`, `safeHttpsUrl`, and formula-safe CSV escaping.
  - `catalog.js` — Official source registry (`OFFICIAL_SOURCES`), 8 mapped Indian municipal profiles (`MCD Delhi`, `BBMP Bengaluru`, `BMC Mumbai`, `GHMC Hyderabad`, `PMC Pune`, `GCC Chennai`, `KMC Kolkata`, `AMC Ahmedabad`) plus an unverified fallback profile, category correction reasons, separate `owner` and `authorised_representative` evidence checklists, escalation ladder, and explicitly labelled illustrative edge-case records (`expired`, `conflicting`, `unavailable`).
  - `engine.js` — Pure, deterministic logic for source freshness (`>180 days` stale detection, expired/conflicting/unavailable/future-date handling), municipality resolution, transparent user-entered assessment breakdown (never invents municipal rates), category correction & notice-window checks, rebate/exemption discovery with stacking warnings, payment reconciliation (shortfall, overpayment, duplicate suspected, pending settlement, FY mismatch, invalid/conflicting receipts), role-aware evidence checklists, redacted plain-text objection draft, safe JSON/CSV exports, and source-correction report formatting.
  - `storage.js` — Browser-only `localStorage` persistence with automatic pre-save PII redaction, version checking, corrupt-JSON recovery, clear-data control, and safe in-memory fallback.
  - `translations.js` — Bilingual UI labels (`en`, `hi`) and plain-language property tax glossary.
  - `GuidePanels.jsx` — Accessible workflow panels for Jurisdiction & Role, Assessment Review, Category Correction, Rebate Discovery, Payment Reconciliation, Evidence & Objection Draft, and Sources & Glossary.
  - `UrbanPropertyTaxGuide.jsx` — Main responsive, keyboard-accessible workspace reusing `StandardPageHeader`, `LoadingState`, `EmptyState`, and `ErrorState`.
  - `workspace.css` — Mobile-first styles with 44px touch targets, `:focus-visible` outlines, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Safeguards
1. **No government affiliation or filing:** Civic Help Setu is an independent informational tool. It does not imply affiliation with any municipal corporation, state government, or tribunal, never submits applications electronically, and never guarantees outcomes.
2. **No invented rates, fees, or deadlines:** Numeric tax rates, rebate percentages, filing fees, pre-deposits, and statutory objection windows that change by annual municipal circular are explicitly marked *"Not verified — verify on official portal"* rather than estimated.
3. **User-entered calculation model:** The assessment calculator computes exclusively from figures entered by the citizen from their official demand notice or active municipal rate schedule. If required rate inputs are missing, it returns `missing_rate_input` instead of substituting defaults. The optional *"Load Illustrative Example"* button uses clearly labelled invented numbers strictly for learning.
4. **Separate owner vs. authorised representative workflows:** Selecting `authorised_representative` activates a dedicated safeguard banner and adds required authorisation checklist items (Letter of Authorisation / Power of Attorney / Board Resolution, scope of authority, counter ID verification notice, and co-owner/heir/society consent where applicable). It also flags owner-only rebates requiring the owner's personal proof and notes that refunds are normally payable only to the assessed owner.
5. **Privacy by design:** Free-text inputs, local case notes, exported JSON/CSV files, and generated objection drafts automatically redact Aadhaar, PAN, phone, email, UPI, IFSC, OTP, bank account, house/flat number, and PID/UPIC/PTIN/UTR/challan patterns.
6. **Transparent edge-case records:**
   - `src-pmc-portal` carries `lastVerifiedDate: '2026-03-15'` (`>180 days` before `2026-12-29`) to visibly demonstrate stale-source detection.
   - `src-example-expired-amnesty`, `src-example-conflicting-window`, and `src-example-unavailable-legacy` are explicitly marked `dataKind: 'illustrative_edge_case'` to demonstrate transparent handling of expired, conflicting, and unavailable municipal records.

## Official Sources Referenced (`2026-12-29`)
- India Code (Central & State Acts): `https://www.indiacode.nic.in/`
- MoHUA: `https://mohua.gov.in/`
- CPGRAMS: `https://pgportal.gov.in/`
- MCD Delhi: `https://mcdonline.nic.in/`
- BBMP Bengaluru: `https://bbmptax.karnataka.gov.in/`
- BMC Mumbai: `https://ptaxportal.mcgm.gov.in/`
- GHMC Hyderabad: `https://www.ghmc.gov.in/`
- PMC Pune: `https://propertytax.punecorporation.org/` *(flagged stale: last verified `2026-03-15`)*
- GCC Chennai: `https://chennaicorporation.gov.in/`
- KMC Kolkata: `https://www.kmcgov.in/`
- AMC Ahmedabad: `https://ahmedabadcity.gov.in/`

## Data-Update Process
1. **Review cadence:** Re-verify municipal portal URLs, annual tax rate circulars, rebate windows, exemption criteria, fees, and appeal deadlines every **90–180 days** (at the start of each financial year in April and mid-year in October).
2. **Updating metadata:** Update `lastVerifiedDate`, `effectiveDate`, `expiresOn`, `dataStatus`, and `GUIDE_META.ruleVersion` in `catalog.js` only after checking the active official municipal circular.
3. **Handling gaps or changes:** Never silently guess missing fees/deadlines or delete broken links. Mark them `stale`, `expired`, `conflicting`, `unverified`, or `unavailable` with an explanatory `notes` entry.
4. **Community reporting:** Contributors can use Tab 7 (*Report Outdated, Missing, or Conflicting Source*) to generate a redacted issue description with the HTTPS official source link.
5. **Release checks:** After any update, run the verification commands below before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/urbanPropertyTaxAssessmentObjectionGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanPropertyTaxAssessmentObjectionGuide src/learn/routes/urban-property-tax-assessment-objection-rebate-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/urbanPropertyTaxAssessmentObjectionGuide src/learn/routes/urban-property-tax-assessment-objection-rebate-guide.js
npm run build
```
