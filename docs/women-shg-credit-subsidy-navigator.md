# Women Self-Help Group Credit Linkage and Subsidy Navigator (`#7296`)

## Overview
An independent, state-aware, WCAG-accessible civic-service workflow guiding women Self-Help Groups (SHGs) through:
- SHG formation and Panchasutra readiness (`SECC-2011` / Gram Sabha-vetted `PIP`)
- Bank linkage and lender-type differences (Scheduled Commercial Banks, RRBs, Cooperative Banks)
- Training and enterprise handholding (`SVEP`, `MED`, `AGEY`, `PMFME` 1-day training)
- Credit support and capital funds (Revolving Fund, Community Investment Fund, interest subvention)
- Subsidy eligibility rules (`PMFME` SHG seed capital vs individual credit-linked subsidy)
- Grievance and escalation channels (Branch/Nodal Officer → RBI CMS Ombudsman, SNA/BMMU, CPGRAMS, RTI Online)
- Local browser staging administrator maintenance (health counts, validation, audit log, reset, JSON/CSV export & validated import)

Route (auto-discovered via `src/learn/LearnRoutes.jsx`):
`/learn/women-shg-credit-subsidy-navigator`

## Module Layout
- `src/learn/routes/women-shg-credit-subsidy-navigator.js` — Auto-discovered Learn route entry.
- `src/features/womenShgCreditSubsidyNavigator/`
  - `catalog.js` — Source-grounded baseline records, states directory, lender-type comparisons, checklist items, and glossary.
  - `schema.js` — Validation schemas, strict calendar date checks, freshness rules (`>90 days` contacts/portals, `>180 days` policy sources), scheme expiry evaluation, and bundle validation.
  - `privacy.js` — PII/OTP/IFSC/UPI/bank-account/SHG-ref redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), HTTPS/authority URL verification, and CSV formula-injection neutralization.
  - `storage.js` — Versioned `localStorage` persistence (`chs.women_shg_credit_subsidy_navigator.v1`) with pre-save redaction, corrupt-payload recovery, and SSR/private-mode memory fallback.
  - `translations.js` — Bilingual (`en` / `hi`) UI copy and safeguard banners.
  - `uiConstants.js` — Stage, grievance issue, and status badge label constants.
  - `engine.js` — Pure jurisdiction-aware router (zero cross-state leakage, Delhi/Chandigarh DAY-NRLM exclusion), lender/scheme lookup, filtering, health summary, checklist readiness, masked grievance draft generator, and admin staging CRUD/import/export.
  - `CitizenPanels.jsx` — Accessible citizen panels (Workflow Router, Schemes & Lenders, Checklist & Follow-Up, Grievance Draft, Official Sources & Glossary).
  - `AdminMaintenancePanel.jsx` — Local-staging administrator workspace.
  - `WomenShgCreditSubsidyNavigator.jsx` — Responsive main workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — Mobile-first styles with `:focus-visible`, 44px touch targets, non-color-only badges, `prefers-reduced-motion`, and `@media print`.
  - `*.test.js` / `*.test.jsx` / `*.ssr.test.jsx` — Unit, component, accessibility, validation, privacy, and SSR tests.

## Assumptions & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with MoRD, MoFPI, MoHUA, RBI, any State Government/SRLM, or any bank. Nothing entered here is submitted to a government portal.
2. **Credit is NOT guaranteed:** Bank loans require independent branch appraisal. Interest subvention reduces interest cost; it does NOT waive loan repayment. RF is a group corpus; CIF is a repayable group loan via VO/CLF.
3. **No live integration:** No live application status, bank rate feed, or scheme-window tracker is claimed.
4. **Reused verified repo sources (`2026-12-07`):** Core facts, dates, verbatim quotes (`≤25 words`), and discrepancies are drawn directly from this repository's verified datasets (`#2493`, `#2512`, `#2532`, `#2550`).
5. **Transparent conflicts, expiry, gaps & historical data:**
   - **Conflicting RF amount:** ₹20,000–₹30,000 (PIB Jul 2025 & Aug 2026) vs ₹10,000–₹15,000 (PIB Dec 2023 explainer). Both are kept visible.
   - **PMFME period ended / unconfirmed:** Guidelines say 2020-21 to 2024-25; PIB backgrounder says 2025-26; PIB 22 May 2026 says extended till September 2026. Marked `expired` / unconfirmed past `2026-09-30`.
   - **Historical Punjab interim PDF:** CIF ₹50,000–₹1,10,000 kept marked `historical` and scoped to Punjab only.
   - **Unavailable sources:** `nrlm.gov.in` (TLS certificate issued for `lokos.in` only; checks not bypassed), `aajeevika.gov.in` (did not connect), central DAY-NRLM grievance contact, and state-specific asset grants/fees.
   - **Stale demo / contact:** PMFME FAQ (Dec 2021) marked `stale` relative to the 90-day contact verification window.
   - **Delhi & Chandigarh exclusion:** Explicitly routed away from DAY-NRLM to DAY-NULM orientation.
6. **Admin staging is local only:** Changes persist only in browser `localStorage` so maintainers can validate and export sanitized JSON/CSV bundles for PR review.

## Content-Update & Maintenance Process
1. Open **Admin Maintenance (Local Preview)** to inspect records flagged `conflicting`, `expired`, `stale`, `unverified`, or `unavailable`.
2. Re-verify every URL, notice date, and eligibility/rate detail on official `.gov.in`, `.nic.in`, `.rbi.org.in`, or verified State SRLM domains (**90 days** for portals/grievance contacts; **180 days** for policy/scheme sources).
3. Add a brief `changeReason` for the local audit log. Keep conflicts or expired notices explicitly labeled rather than guessing values.
4. Export the sanitized JSON staging bundle, update `catalog.js` and `NAVIGATOR_META.ruleVersion` via a pull request, and run the verification commands below before merging.

## Verification Commands
```bash
npx vitest run src/features/womenShgCreditSubsidyNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/womenShgCreditSubsidyNavigator src/learn/routes/women-shg-credit-subsidy-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/womenShgCreditSubsidyNavigator src/learn/routes/women-shg-credit-subsidy-navigator.js
npm run build
```
