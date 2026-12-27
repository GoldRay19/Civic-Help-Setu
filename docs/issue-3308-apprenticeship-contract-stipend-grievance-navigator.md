# Apprenticeship Contract, Stipend and Training-Grievance Navigator (`#3308`)

- **Issue**: `#3308` — `[NSOC26][level2][feature] Apprenticeship Contract, Stipend and Training-Grievance Navigator`
- **Route**: `/learn/apprenticeship-contract-stipend-grievance-navigator`
- **Route Module**: `src/learn/routes/apprenticeship-contract-stipend-grievance-navigator.js` (auto-discovered by `src/learn/LearnRoutes.jsx`; zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*`, or existing apprenticeship pages)
- **Feature Directory**: `src/features/apprenticeshipNavigator/`

## Acceptance Criteria Mapping

1. **Distinguish Apprentices From Regular Employees and Other Trainees (`catalog.js`, `navigatorEngine.js`, `ApprenticeshipNavigator.jsx`)**:
   - Presents a side-by-side statutory comparison across **Registered Statutory Apprentices (NAPS)**, **Graduate/Technician/Diploma Apprentices (NATS)**, **Regular Employees / Contract Workers**, and **Company Trainees / Unregistered Interns / Probationers**.
   - Explains **Section 18 of the Apprentices Act, 1961** (registered apprentice as a trainee and not a worker), contract registration requirements, EPF/ESI/Labour Code boundaries, and how unregistered trainees or misclassified workers follow separate Labour Commissioner / SAMADHAN channels rather than Apprenticeship Adviser routes.
   - Includes an interactive **Legal-Status & Framework Screening** tool (`evaluateTraineeStatus`) that highlights portal registration mismatches, missing training curricula, and payroll deduction anomalies without issuing binding legal verdicts.

2. **Link to Official Apprenticeship Portals and Current Rules (`catalog.js`, `navigatorEngine.js`)**:
   - Validates and links exclusively to allowlisted HTTPS official portals: `apprenticeshipindia.gov.in` (NAPS), `nats.education.gov.in` (NATS 2.0), `msde.gov.in`, `dgt.gov.in`, `indiacode.gov.in`, `egazette.gov.in`, `skillindiadigital.gov.in`, regional BOAT/BOPT portals (`boatnr.org`, `boat-srp.com`, `boatwr.education.gov.in`, `bopter.gov.in`), regional RDSDE/DVET portals, `pgportal.gov.in` (CPGRAMS), `rtionline.gov.in`, `samadhan.labour.gov.in`, `nalsa.gov.in` (`15100`), and `cybercrime.gov.in` (`1930`).
   - Displays current minimum stipend rules under **Rule 11 of the Apprenticeship Rules, 1992** as revised by **Gazette Notification G.S.R. 610(E)** (dated 03 Sep 2025, effective 11 Sep 2025: ₹6,800–₹12,300/month across seven qualification categories), alongside **Rule 12** working hours (42–48 hrs/wk; 8 AM–6 PM cap for under-18), **Rule 13** leave norms (12 CL / 15 ML / 10 EL), and **Section 7 / Rule 8** premature termination requirements.
   - Clearly separates **Official Portals & Statutes** (`isIllustrativeDemo: false`) from **`[Illustrative Demo]`** walkthroughs (`isIllustrativeDemo: true`) with source freshness badges (`fresh` ≤90d, `aging` 91–180d, `stale` >180d) and CWE-1236-safe CSV export.

3. **Contract / Stipend Discrepancy Checklist and Escalation Contacts (`catalog.js`, `navigatorEngine.js`, `storage.js`)**:
   - 14-item structured discrepancy checklist grouped into 4 stages (`1. Contract Registration & Status`, `2. Stipend Floor, Deductions & DBT`, `3. Training Hours, Leave, Safety & Mentorship`, `4. Termination, Assessment & Escalation`), each citing specific statutory/rule references and verified HTTPS sources.
   - Filterable **Official Escalation Contacts Directory** spanning NAPS portal support, NATS 2.0 / regional BOAT-BOPT boards, RDSDEs, state DVET portals, CPGRAMS, RTI Online, SAMADHAN (for non-apprentices), NALSA (`15100`), and Cyber Crime (`1930`), plus an explicit unavailable-directory fallback when `Other State / UT` is selected.
   - Local-only state persistence (`localStorage` after user mutation, with SSR/in-memory fallback) and a privacy-safe `.txt` Grievance & Clarification Brief Builder.

4. **Do Not Imply That Every Workplace Trainee Is Legally an Apprentice (`privacy.js`, `navigatorEngine.js`, `ApprenticeshipNavigator.jsx`)**:
   - Persistent top boundary banner (*"Not Every Workplace Trainee Is Legally an Apprentice"*) and urgent helpline strip (`112`, `15100`, `1930`, zero candidate registration fees).
   - `evaluateTraineeStatus` always sets `neverImpliesAllTraineesAreApprentices: true` and `canAdjudicateLegalStatus: false`.
   - `scanUnsafeClaims` and `scanSensitiveInput` reject both PII (email, phone, Aadhaar, PAN, IFSC, bank account, UPI, credentials) and blanket assertions that every workplace trainee or unregistered intern holds statutory apprentice status before allowing brief generation.

## Verification

```bash
npx vitest run src/features/apprenticeshipNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/apprenticeshipNavigator/ src/learn/routes/apprenticeship-contract-stipend-grievance-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/apprenticeshipNavigator/ src/learn/routes/apprenticeship-contract-stipend-grievance-navigator.js
npm run contracts:check
npm run build
```
