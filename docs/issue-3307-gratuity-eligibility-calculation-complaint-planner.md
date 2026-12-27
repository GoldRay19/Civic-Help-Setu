# Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner (`#3307`)

- **Issue**: `#3307` — `[NSOC26][level2][feature] Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner`
- **Route**: `/learn/gratuity-eligibility-calculation-complaint-planner`
- **Route Module**: `src/learn/routes/gratuity-eligibility-calculation-complaint-planner.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or unrelated files)
- **Feature Directory**: `src/features/gratuityPlanner/`

## Acceptance Criteria Mapping

1. **Explain Service-Period and Wage-Input Concepts With Current Official Law (`catalog.js`, `GratuityPlanner.jsx`)**:
   - Reflects the **Code on Social Security, 2020** (Act No. 36 of 2020, Chapter V Sections 53–58 and Section 2(88) uniform wages definition, enforced effective **21 November 2025**) and the **Social Security (Central) Rules, 2026** (Draft `G.S.R. 935(E)` on 30 Dec 2025; Final `G.S.R. 344(E)` on **8 May 2026**), alongside legacy **Payment of Gratuity Act, 1972** cross-references for pre-21 Nov 2025 exits and transitioning state rules.
   - Details establishment coverage (`10+` employees), standard `5`-year continuous service, Section 54 deemed continuous service (`4 years + 240 days` for 6-day week; `4 years + 190 days` for 5-day week / underground mines), Direct Fixed-Term Employee `1`-year pro-rata eligibility (explicitly distinguished from third-party outsourced contractor staff), `3`-year Working Journalist rule, Death/Disablement minimum-service waiver, and strict `> 6 months` rounding.
   - Explains last-drawn `Basic + DA + Retaining Allowance`, the Section 2(88) `50%` allowance exclusion cap (adding back excess excluded allowances from 21 Nov 2025 onwards), pre-21 Nov 2025 legacy Section 2(s) rules, and the ₹20,00,000 statutory ceiling.

2. **Show an Indicative Calculation Only When All Required Inputs/Rules Are Supported (`plannerEngine.js`, `GratuityPlanner.jsx`)**:
   - `evaluateGratuityEstimate` enforces a strict 4-stage support gate (`incomplete_or_invalid_inputs`, `unsupported_or_disputed_rule`, `not_eligible_tenure`, and `supported_indicative_estimate`).
   - Withholds any rupee calculation for incomplete/invalid inputs, ineligible tenure, under-10 establishments, government CCS pension roles, registered apprentices, outsourced contractor disputes, piece-rated workers, seasonal establishments, Section 53(5) better-terms schemes, Section 53(6) misconduct forfeiture allegations, unverified service breaks, disputed wage components, pre-Nov-2025 sub-5-year FTE claims, or sub-6-month death/disablement tenures.
   - Displays transparent step-by-step math (`(Effective Monthly Wages × 15 × Counted Years) ÷ 26`, capped at ₹20,00,000) ONLY when all inputs and statutory rules are supported.

3. **Provide Forms, Authority Links and a Deadline Checklist (`catalog.js`, `plannerEngine.js`, `storage.js`, `GratuityPlanner.jsx`)**:
   - Cross-references **Form III / IV / V / VI** (Social Security (Central) Rules, 2026) with legacy **Form F / I-K / L-M / N / O / T** (1972 Rules).
   - Links only to allowlisted HTTPS official portals (`labour.gov.in`, `clc.gov.in`, `samadhan.labour.gov.in`, `indiacode.nic.in`, `egazette.gov.in`, `pib.gov.in`, `pgportal.gov.in`, `nalsa.gov.in`, `cybercrime.gov.in`, and verified state labour portals, with an explicit `Other State / UT` fallback).
   - Includes a 14-item 4-stage deadline & evidence checklist, optional separation/application date milestone helper (30-day payout window, simple interest trigger, 90/180-day authority window + condonation note, 60-day appeal, Collector recovery), and CWE-1236-safe CSV catalog export.

4. **Clearly Label Estimates and Direct Disputed Cases to the Competent Authority / Legal Aid (`privacy.js`, `plannerEngine.js`, `GratuityPlanner.jsx`)**:
   - Every computed result carries `INDICATIVE ESTIMATE ONLY — NON-BINDING` labeling (`canAdjudicateClaim: false`, `isBindingCalculation: false`).
   - Disputed or unsupported scenarios render dedicated routing links to **SAMADHAN (`samadhan.labour.gov.in`)**, the jurisdictional **Competent / Controlling Authority**, and **NALSA Free Legal Aid (`15100`, `nalsa.gov.in`)**, paired with a PII-scrubbed complaint preparation brief builder (`scanSensitiveInput`, `scanUnsafeClaims`).

## Verification

```bash
npx vitest run src/features/gratuityPlanner/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/gratuityPlanner/ src/learn/routes/gratuity-eligibility-calculation-complaint-planner.js
npx eslint -c eslint.security.config.js src/features/gratuityPlanner/ src/learn/routes/gratuity-eligibility-calculation-complaint-planner.js
npm run build
```
