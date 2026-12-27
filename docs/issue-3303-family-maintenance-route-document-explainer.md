# Family Maintenance Application Route and Document Preparation Explainer (`#3303`)

- **Issue**: `#3303` — `[NSOC26][level2][feature] Family Maintenance Application Route and Document Preparation Explainer`
- **Route**: `/learn/family-maintenance-application-route-explainer`
- **Route Module**: `src/learn/routes/family-maintenance-application-route-explainer.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or unrelated files)
- **Feature Directory**: `src/features/familyMaintenanceExplainer/`

## Acceptance Criteria Mapping

1. **Distinguish the Relevant Statutory Routes and Forum Jurisdiction (`catalog.js`, `explainerEngine.js`, `FamilyMaintenanceExplainer.jsx`)**:
   - Compares six statutory frameworks in India:
     1. **BNSS, 2023 Section 144** (replacing CrPC, 1973 Section 125 from 1 July 2024) — secular summary maintenance for wives, minor/disabled-major children, and parents before the **Family Court** (Family Courts Act Sec. 7(2)(a)) or **JMFC** fallback.
     2. **Protection of Women from Domestic Violence Act, 2005 (PWDVA) Sections 12, 20 & 23** — monetary, protection (Sec. 18), and residence (Sec. 19) relief before the **JMFC / Metropolitan Magistrate** (Sec. 27) or connected pending Family/Civil Court proceeding (Sec. 26), supported by Protection Officers and One Stop Centres.
     3. **Maintenance and Welfare of Parents and Senior Citizens Act, 2007 Sections 4, 5, 9 & 23** — parent and 60+ senior-citizen claims and conditional gift/transfer revocation before the **SDM/SDO Maintenance Tribunal** (with **DM/Collector Appellate Tribunal**, Section 17 representation notice, and **Section 12 anti-duplication election rule** against parallel BNSS Sec. 144 / CrPC 125 claims).
     4. **Hindu Marriage Act, 1955 Sections 24, 25 & 26** — ancillary *pendente lite* and permanent alimony for **either spouse (wife or husband)** plus minor children within pending/decreed HMA proceedings.
     5. **Hindu Adoptions and Maintenance Act, 1956 Sections 18, 19 & 20** — standalone civil family maintenance for Hindu wives, widowed daughters-in-law, minor children, unmarried adult daughters unable to self-maintain, and aged/infirm parents.
     6. **Special Marriage Act, 1954 (Secs. 36–37) & Other Personal-Law Routes** — SMA, Indian Divorce Act 1869, Parsi Marriage & Divorce Act 1936, and MWPRD Act 1986 alongside the secular BNSS Sec. 144 option.
   - Interactive **Route & Forum Jurisdiction Explorer** and searchable **Forum Jurisdiction Matrix** clarifying what Family Courts, JMFCs, SDM Maintenance Tribunals, District/Civil Courts, and DLSA/One Stop Centres handle vs. do not handle, plus *Rajnesh v. Neha* overlapping-proceeding disclosure guidance.

2. **Provide a Neutral Preparation Checklist and Official Legal-Aid Links (`catalog.js`, `explainerEngine.js`, `privacy.js`, `storage.js`, `FamilyMaintenanceExplainer.jsx`)**:
   - 12-item 4-stage interactive preparation checklist (`1. Safety, Forum & Overlap Check`, `2. Relationship & Dependency Records to Ask About`, `3. Income, Assets & Expense Preparation (Offline)`, `4. Free Legal Aid & Authority Follow-Up`) persisted locally in `localStorage` only after user interaction (with SSR-safe memory fallback).
   - 5-category **Documents to Ask About** reference (including what to ask counsel if originals are missing or withheld) and a local-only, privacy-guarded **Consultation Question Sheet Builder** + CWE-1236-safe CSV export.
   - Filterable directory of verified HTTPS official authority portals (`nalsa.gov.in`, `scourtapp.nic.in/lsams/`, `tele-law.in`, `services.ecourts.gov.in`, `districts.ecourts.gov.in`, `indiacode.nic.in`, `wcd.gov.in`, `socialjustice.gov.in`, `112.gov.in`, `cybercrime.gov.in`), cleanly separated from `[Illustrative Demo]` entries.

3. **Avoid Predicting Amounts or Outcomes Without a Legally Validated Calculation Method (`catalog.js`, `explainerEngine.js`, `privacy.js`, `FamilyMaintenanceExplainer.jsx`)**:
   - Persistent top guardrail (`NO AMOUNT OR OUTCOME PREDICTION · NOT LEGAL ADVICE OR AN OFFICIAL FILING PORTAL`), zero rupee/percentage calculator inputs or outputs, an explicit **Factors Authorities Typically Examine** reference table explaining why automated calculators are omitted, and `scanUnsafeClaims` blocking amount/percentage predictions or win guarantees in local drafts.
   - Engine outputs enforce `predictsMaintenanceAmount: false`, `predictsOutcome: false`, `hasLegallyValidatedCalculator: false`, `determinesEligibilityOrJurisdiction: false`, and `submitsCourtFiling: false`.

4. **Include a Safety Notice for Coercion, Threats or Urgent Protection Needs (`catalog.js`, `explainerEngine.js`, `FamilyMaintenanceExplainer.jsx`)**:
   - Prominent persistent top **Safety Notice** covering physical violence, coercion, threats, document confiscation, and forced eviction, with safe-device / private-browsing guidance, a **Quick-Clear Local Notes** button, urgent protection route context (PWDVA Sec. 18/19, Protection Officers, One Stop Centres, MWPSC Sec. 23), and direct `tel:` links for `112`, `181`, `1098`, `14567`, `15100`, and `1930`.

## Verification

```bash
npx vitest run src/features/familyMaintenanceExplainer/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/familyMaintenanceExplainer/ src/learn/routes/family-maintenance-application-route-explainer.js
npm run lint:security
npm run contracts:check
npm run build
```
