# Disability Tax Deduction and Filing Document Preparation Assistant (#3740)

A tax-year-specific, source-grounded, jurisdiction-aware explainer and filing document preparation assistant for Indian income-tax deductions for persons with disabilities and dependants.

- **Routes:** `/disability-tax-deduction` and `/services/disability-tax-deduction` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Page & Styles:** `src/pages/DisabilityTaxDeductionPage.jsx`, `src/pages/DisabilityTaxDeductionPage.css`
- **Structured Data:** `src/data/disabilityTaxDeductionData.js`
- **Domain Service & Privacy Engine:** `src/services/disabilityTaxDeductionService.js`
- **Consent-Gated Local Storage:** `src/services/disabilityTaxDeductionStorage.js` (allowlisted as `chs_disability_tax_prep_v1` in `src/services/sensitiveStorageGuardService.js`)

---

## 1. Data Schema

All tax-year rules, worked examples, document checklists, and jurisdiction facilitation records live in `src/data/disabilityTaxDeductionData.js` rather than being hardcoded into UI components.

### Statutory Rule Record (`DISABILITY_TAX_RULES`)

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Unique lowercase hyphenated slug. |
| `taxYearIds` | `string[]` | Applicable tax-year / assessment-year IDs (`AY_2023_24`, `AY_2024_25`, `AY_2025_26`, `AY_2026_27`, `TAX_YEAR_2026_27`). |
| `category` | `string` | Topic (`self_deduction`, `dependant_deduction`, `certificate_form_10ia`, `regime_eligibility`, `transport_allowance`, `medical_treatment_distinction`, `act_2025_transition`, `filing_window`). |
| `statutoryProvision` | `string` | Exact section and statute (e.g., `Section 80U, Income-tax Act, 1961` or `Section 154, Income-tax Act, 2025`). |
| `title` | `string` | Rule heading. |
| `summary` | `string` | Detailed statutory summary. |
| `plainLanguage` | `string` | Plain-language citizen summary. |
| `status` | `'active' \| 'expired' \| 'paused' \| 'unavailable' \| 'awaiting_verification'` | Transparent lifecycle state. |
| `issuingAuthority` | `string` | Issuing statutory authority (e.g., CBDT, Income Tax Department, DEPwD). |
| `officialSourceUrl` | `string` | Verified `https://` official URL (`safeHttpUrl` checked). |
| `publicationDate` | `string \| null` | `YYYY-MM-DD` date printed on the source, or `null` if unprinted. |
| `effectiveDate` | `string \| null` | `YYYY-MM-DD` effective date, or `null` if unknown. |
| `jurisdiction` | `{ level, states, districts, localBody }` | Validated by `src/services/jurisdictionService.js`. |
| `lastVerifiedAt` | `string` | `YYYY-MM-DD` date when a maintainer last verified the official source. |
| `assessmentYearFlag` | `{ isAssessmentYearSensitive: boolean, refreshNote: string }` | Flags rules requiring assessment-year verification. |
| `caveats` | `string[]` | Key caveats (regime, non-duplication, zero-tax income, expiry). |
| `translations` | `object` (optional) | Reviewed translations keyed by locale (`hi`, `bn`, `ta`). |

---

## 2. Official Source Verification & Annual Assessment-Year Refresh Process

1. **Official sources only:** Verify provisions, forms, and filing treatment against `incometax.gov.in`, `incometaxindia.gov.in`, `eportal.incometax.gov.in`, `pib.gov.in`, and `swavlambancard.gov.in`.
2. **Never invent amounts, deadlines, contacts, or outcomes:**
   - Standard flat deductions under Sections 80U / 80DD (1961 Act) and Sections 154 / 127 (2025 Act) are ₹75,000 (40%–<80%) and ₹1,25,000 (80%+ severe disability), available when opting out of the default New Tax Regime.
   - Transport Allowance exemption under Section 10(14)(ii) read with Rule 2BB is ₹3,200/month for eligible blind, deaf & dumb, or lower-limb orthopaedically disabled salaried employees under both regimes.
   - Unverified subordinate form codes for Tax Year 2026-27 (Income-tax Rules, 2026) and unverified regional ASK camp schedules are explicitly marked `awaiting_verification` or `unavailable`.
3. **180-day staleness threshold (`STALE_SOURCE_MAX_AGE_DAYS = 180`):**
   - `isSourceStale(lastVerifiedAt, referenceDate)` flags records older than 180 days.
   - `getEffectiveTaxRuleState()` marks stale active records as `awaiting_reverification` (`canShowVerifiedDetails: false`).
4. **Annual refresh checklist:** After each Union Budget / Finance Act and CBDT ITR schema release:
   - Check slab/regime rules and deduction limits on `incometax.gov.in`.
   - Update `TAX_YEAR_OPTIONS` (mark superseded filing windows `expired` as needed).
   - Verify renumbered Income-tax Rules 2026 medical certificate forms before promoting `act-2025-new-forms-unverified` to `active`.
   - Refresh `lastVerifiedAt` dates and rerun provenance tests.

---

## 3. How Maintainers Add or Update Jurisdictions

1. Use canonical State/UT names from `INDIAN_STATES_AND_UTS` in `src/data/jurisdictions.js`.
2. Verify an official State/UT Differently Abled / Social Welfare / Health Medical Board portal URL (`https://...gov.in` or `.nic.in`).
3. Add or update the State/UT entry in `RESEARCHED_JURISDICTION_RECORDS` inside `src/data/disabilityTaxDeductionData.js` with `status`, `issuingAuthority`, `officialSourceUrl`, `portalUrl`, `publicationDate`, `effectiveDate`, and `lastVerifiedAt`.
4. Unlisted States/UTs are automatically materialized as `awaiting_verification` by `buildAllJurisdictionSupportRecords()` so no regional contact or board schedule is ever invented.
5. Run provenance and filter tests:
   ```bash
   npx vitest run src/services/disabilityTaxDeductionService.test.js
   ```

---

## 4. Privacy & Consent Boundaries

- **Data minimization:** Never collects PAN, Aadhaar, UDID numbers, exact income amounts, ITR acknowledgement numbers, bank account/IFSC details, phone numbers, or emails.
- **Consent-gated storage (`chs_disability_tax_prep_v1`):** Checklist ticks and private prep notes persist to `localStorage` via `safeStorageWrite()` **only after explicit user consent**.
- **PII blocking & export/delete:** `hasSensitivePersonalData()` blocks PAN, Aadhaar, UDID numbers, IFSC codes, phone numbers, emails, and OTPs in search inputs and private notes. Users can export JSON, delete all local notes, or withdraw consent anytime.
- **Share URLs & analytics:** `buildSafeTaxShareUrl()` and `buildSafeTaxAnalyticsEvent()` exclude private notes, checklist state, income-band choices, claim role, and PII-like search terms.

---

## 5. Automated & Manual Verification

### Automated Tests

```bash
npx vitest run \
  src/services/disabilityTaxDeductionService.test.js \
  src/services/disabilityTaxDeductionStorage.test.js \
  src/pages/DisabilityTaxDeductionPage.test.jsx \
  src/utils/diagnostics.test.js \
  src/utils/routeDiagnosticsMonitor.test.js \
  src/utils/translationCoverage.test.js \
  src/services/sensitiveStorageGuardService.test.js \
  src/components/Navbar.test.jsx \
  src/pages/Services.test.jsx
```

### Manual Test Steps

1. **Mobile & Desktop Layout:** Open `/disability-tax-deduction` at `375px` and `1280px`; confirm zero horizontal overflow, legible tables, and `>= 44px` touch targets.
2. **Keyboard & Assistive Technology:**
   - Tab through skip links, Tax-Year tabs (`ArrowLeft` / `ArrowRight` / `Home` / `End`), readiness form, filters, checklist items, and notes controls.
   - Verify visible `:focus-visible` outlines, `role="alert"` on invalid submits or PII entries, and `role="status"` announcements.
   - Toggle **Plain Language Mode**, **Text Size** (`large` / `xlarge`), **High Contrast**, and **Read Summary Aloud**.
3. **Deduction vs. Cash Benefit & Tax-Year Switching:** Verify Section 80U / 80DD (1961 Act), Sections 154 / 127 (2025 Act), AY 2023-24 (`Expired`), Tax Year 2026-27 unverified form notice (`Awaiting verification`), and the ₹0 cash-refund explanation for zero-tax incomes.
4. **Offline, Service-Unavailable & Localization Fallback:** Toggle offline mode and verify local rules/checklist work; test Hindi (`hi`) vs Tamil (`ta`) fallback banner and `UntranslatedBadge`.
5. **Privacy & Storage Consent:** Confirm notes are blocked without consent, PAN/Aadhaar/IFSC are rejected in notes and search, JSON export downloads, and deleting notes / unchecking consent clears `chs_disability_tax_prep_v1`.
