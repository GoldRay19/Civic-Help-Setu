# Public Market Trader Licence Fee Revision & Renewal Objection Evidence Workspace (`#5509`)

## Overview
- **Issue**: `#5509` — `[NSOC26][level3][feature] Public Market Trader Licence Fee Revision and Renewal Objection Evidence Workspace`
- **Route**: `/learn/public-market-trader-licence-workspace` (auto-discovered via [`src/learn/routes/public-market-trader-licence-workspace.js`](../src/learn/routes/public-market-trader-licence-workspace.js); zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or shared registries)
- **Feature Module**: [`src/features/publicMarketTraderLicenceWorkspace/`](../src/features/publicMarketTraderLicenceWorkspace/)

## Functional Scope & Acceptance Guarantees

1. **Schedule Comparison Across Categories & Effective Periods (`catalog.js`, `workspaceEngine.js`)**
   - Compares prior, pre-revision, mid-year revised, and current published fee schedules across five licence categories (`CAT-A` Covered Retail, `CAT-B` Perishable Produce, `CAT-C` Cold-Chain/Meat/Dairy, `CAT-D` Semi-Wholesale/Bulk Bay, `CAT-E` Weekly Haat/Seasonal).
   - Computes mid-year split-period estimates when a billing period spans a revision boundary.
2. **Non-Official Assessment Guardrail**
   - Every schedule comparison, mid-year split estimate, reconciliation breakdown, and export enforces `isOfficialAssessment: false` and `assessmentAuthorityStatus: 'ESTIMATED_COMPARISON_NOT_OFFICIAL_ASSESSMENT'`.
   - Estimated comparisons are never presented as an official municipal assessment or legal determination.
3. **Missing Schedule Pages & Conflicting Circulars**
   - Explicitly tracks `scheduleCompleteness` (`complete` / `partial`) and `missingPages[]` (for example, BMC 2025 extract missing Pages 4 and 7) without fabricating missing slabs.
   - Surfaces known conflicting circulars side-by-side (`CONFLICTING_CIRCULARS`) and trader-noted conflicting circular references without silently picking a winner.
4. **Separate & Versioned Local Authority Rules**
   - Local authorities (`mcd_markets`, `bmc_markets`, `bbmp_markets`, `lmc_markets`) maintain independent, versioned rulesets (`rulesetVersion`, `priorRulesetVersion`, `gracePeriodDays`, `lateFeeRule`, `partialPaymentAllocationRule`, and isolated schedules).
5. **Four-Part Fee Distinction & Partial Payment Reconciliation**
   - Explains and separates **Licence Renewal Fee**, **Category / Scope Change Fee**, **Late Renewal Penalty**, and **Prior-Period Arrears**.
   - Reconciles partial payments and flags uncredited challans omitted from demand notices.
6. **Document Index, Follow-Up Chronology & Verified Channels**
   - Generates a numbered, cross-referenced Document Index with masked references and missing-page flags.
   - Produces a sorted chronological Follow-Up Timeline and links exclusively to verified `.gov.in` / `.nic.in` HTTPS grievance and appeal portals.
7. **Privacy Redaction in Exports (`privacy.js`)**
   - Automatically detects and redacts personal identifiers (names, family cues, phone, email, Aadhaar, Voter ID, passport, residential address), bank identifiers (account numbers, IFSC, UPI, UTR/cheque refs), and tax identifiers (PAN, GSTIN, TAN, TIN, PTIN) across `.txt`, `.json`, and formula-safe `.csv` exports.

## File Map

| File | Purpose |
| --- | --- |
| `src/learn/routes/public-market-trader-licence-workspace.js` | Zero-conflict auto-discovered Learn route definition |
| `src/features/publicMarketTraderLicenceWorkspace/catalog.js` | Versioned authority rulesets, fee schedules, conflicting circulars, fee explainers, verified portals, and sample scenarios |
| `src/features/publicMarketTraderLicenceWorkspace/privacy.js` | Personal/bank/tax identifier detection & redaction, reference masking, URL validation, CSV formula protection |
| `src/features/publicMarketTraderLicenceWorkspace/workspaceEngine.js` | Schedule comparator, mid-year estimator, anomaly detector, 4-part reconciliation, document index, chronology, and export builders |
| `src/features/publicMarketTraderLicenceWorkspace/storage.js` | SSR-safe `localStorage` persistence with in-memory fallback |
| `src/features/publicMarketTraderLicenceWorkspace/MarketTraderLicenceWorkspace.jsx` | Accessible tabbed workspace UI |
| `src/features/publicMarketTraderLicenceWorkspace/workspace.css` | Theme-aware (dark/light) and print-ready styles |

## Verification

```bash
npx vitest run src/features/publicMarketTraderLicenceWorkspace src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicMarketTraderLicenceWorkspace src/learn/routes/public-market-trader-licence-workspace.js
npm run lint:security
npm run contracts:check
npm run build
```
