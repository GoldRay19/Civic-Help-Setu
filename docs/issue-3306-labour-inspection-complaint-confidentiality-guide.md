# Labour-Inspection Complaint Confidentiality and Follow-Up Guide (`#3306`)

- **Issue**: `#3306` — `[NSOC26][level2][feature] Labour-Inspection Complaint Confidentiality and Follow-Up Guide`
- **Route**: `/learn/labour-inspection-complaint-confidentiality-guide`
- **Route Module**: `src/learn/routes/labour-inspection-complaint-confidentiality-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or unrelated files)
- **Feature Directory**: `src/features/labourInspectionGuide/`

## Acceptance Criteria Mapping

1. **Route by Establishment Type and State/Central Jurisdiction (`catalog.js`, `guideEngine.js`, `LabourInspectionGuide.jsx`)**:
   - Routes across 8 jurisdiction profiles (`Central Sphere`, `Maharashtra`, `Karnataka`, `Tamil Nadu`, `NCT of Delhi`, `Uttar Pradesh`, `Other State / UT` non-substituting fallback pointing to `clc.gov.in/state-labour-departments/` and `labour.gov.in`, and `Not Sure — Check Central vs State Sphere`).
   - Routes across 9 establishment categories (`Factory / Manufacturing`, `Shop / Commercial / IT`, `Mine / Oilfield`, `Major Port / Dock`, `Building & Construction`, `Contract / Outsourced Workforce` routed by Principal Employer sphere under IR Code Sec. 2(b) proviso, `EPF / ESIC Default`, `Suspected Child / Adolescent Labour`, and `Unorganised / Migrant / Gig`).
   - Distinguishes specialized Central Inspectorates (**DGMS** for mines, **DGFASLI / Inspector of Dock Safety** for major ports, **CLC(C) / SAMADHAN** for Central Sphere wages & IR, **EPFiGMS / ESIC**, **PENCIL** District Nodal Officer, **e-Shram GMS**) from State **DISH / Chief Inspector of Factories** and State Labour Commissionerates.

2. **Explain Anonymous / Confidential Options Only When Confirmed by Official Rules (`catalog.js`, `guideEngine.js`, `LabourInspectionGuide.jsx`)**:
   - **Confirmed Statutory Source Non-Disclosure (Not True Anonymity)**: **OSHWC Code, 2020 Section 39(3)** (and legacy **Factories Act, 1948 Section 118A**) bars Chief Inspector-cum-Facilitators / Inspector-cum-Facilitators from disclosing complaint sources without complainant consent (explicitly overriding the RTI Act, 2005) and prohibits telling the employer during inspection that the visit was triggered by a complaint (with **Sec. 121** breach penalties).
   - **Confirmed RTI Exemption**: **RTI Act, 2005 Section 8(1)(g)** shields information endangering physical safety or identifying confidential law-enforcement sources.
   - **Confirmed Anonymous / Pseudonymous Restriction**: **DoPT OM No. 104/76/2011-AVD.I**, **CVC Circulars**, and **CPGRAMS / SAMADHAN / EPFiGMS** OTP portal rules do NOT act on unverified anonymous/pseudonymous complaints.
   - **Confirmed Employer Notification Limitation**: Individual back-wage, overtime, gratuity, bonus, and termination claims under **Code on Wages, 2019 Sec. 45 / Central Rule 53 (2026)** and **SAMADHAN** require issuing notice to the employer.
   - **Confirmed Scope Warning**: **Whistle Blowers Protection Act, 2014** applies only to public servants and has not been brought into force/notified; **Companies Act, 2013 Sec. 177(9)** covers only internal corporate vigil mechanisms. Unconfirmed state-level anonymous intake options are explicitly marked *Not confirmed by official rule — verify directly*.

3. **Provide a Safe Evidence Checklist and Reference-Number Tracker (`catalog.js`, `guideEngine.js`, `storage.js`, `privacy.js`, `LabourInspectionGuide.jsx`)**:
   - 12-item 4-stage safe evidence checklist paired with a **Safe vs Do-NOT-Take Evidence Matrix** (warning against taking trade secrets, client databases, or coworkers' unredacted PII, and reminding workers to use personal devices/networks).
   - Local-only (`localStorage` after user action, SSR-safe fallback) **Reference-Number & Follow-Up Tracker** with strict ISO date checks, PII blocking (`scanSensitiveInput`), CWE-1236-safe CSV export (`sanitizeCsvCell`), `[Illustrative Demo]` sample toggle, and a PII-scrubbed follow-up preparation brief builder.

4. **Make No Promise of Anonymity or Enforcement Outcome (`privacy.js`, `guideEngine.js`, `LabourInspectionGuide.jsx`)**:
   - Persistent top boundary banner (`NO PROMISE OF ANONYMITY OR ENFORCEMENT OUTCOME`) and urgent support strip (`112`, `1098`, `15100`, `1930`).
   - Engine outputs always carry `promisesAnonymity: false`, `promisesEnforcementOutcome: false`, and `guaranteesDeadline: false`.
   - `scanUnsafeClaims` blocks generating briefs or saving tracker notes that promise guaranteed anonymity or guaranteed inspections/recoveries.

## Verification

```bash
npx vitest run src/features/labourInspectionGuide/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/labourInspectionGuide/ src/learn/routes/labour-inspection-complaint-confidentiality-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/labourInspectionGuide/ src/learn/routes/labour-inspection-complaint-confidentiality-guide.js
npm run contracts:check
npm run build
```
