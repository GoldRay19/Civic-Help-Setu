# University Examination Result Revaluation and Grievance Workflow (`#7301`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/university-exam-revaluation-grievance-workflow`
  - Route registry file: [`src/learn/routes/university-exam-revaluation-grievance-workflow.js`](../src/learn/routes/university-exam-revaluation-grievance-workflow.js) (auto-discovered by `src/learn/LearnRoutes.jsx` — zero shared files such as `src/App.jsx`, `Navbar.jsx`, or `Services.jsx` are modified).
- **Feature directory:** [`src/features/universityExamRevaluationGrievanceWorkflow/`](../src/features/universityExamRevaluationGrievanceWorkflow/)
  - `schema.js` — Strict validators for real calendar ISO dates, HTTPS-only URLs, routing inputs, follow-up logs, citizen gap reports, and local administrator calendar/fee/source overrides.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds exam-specific redaction (roll/seat/hall-ticket/PRN/enrollment/APAAR/ABC/challan/UTR/transaction IDs, Aadhaar/VID, IFSC, UPI, bank account numbers, OTP/PIN/passwords, labeled names/DOB), HTTPS-only URL enforcement, and OWASP formula-safe CSV escaping.
  - `catalog.js` — Five configurable tracks (`revaluation`, `scrutiny`, `answer_script_access`, `result_correction`, `university_grievance`), eleven university/jurisdiction profiles including `AUTONOMOUS`, `PRIVATE_DEEMED`, and safe `OTHER` fallback, five-level university grievance escalation ladder, official HTTPS portals, plain-language glossary, and transparent edge-case disclosures (`stale`, `missing`, `conflicting`, `expired`, `unavailable`).
  - `engine.js` — Pure, deterministic freshness evaluation (`>180 days` stale detection, expiry detection, missing HTTPS URL checks), admin override merging, multi-factor branching planner, redacted plain-text draft builder, JSON export, and OWASP formula-safe audit CSV export.
  - `storage.js` — Offline-first `localStorage` persistence with pre-save redaction and safe in-memory fallback for SSR / restricted storage environments.
  - `translations.js` — Bilingual UI strings (`en`, `hi`) and non-color-only status labels (`symbol + text`).
  - `CitizenPanels.jsx` — Accessible panels for guided checklist, redacted draft & local follow-up log, escalation ladder, filterable institution calendar/fee directory, citizen gap report form, and plain-language glossary.
  - `AdminPanel.jsx` — Local browser-simulation Administrator Maintenance Console for freshness KPIs, institution calendar/fee/source overrides with strict validation, citizen gap-report review queue, local audit log, CSV export, and override revert/reset.
  - `UniversityExamRevaluationWorkflow.jsx` — Main workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), keyboard-accessible tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), skip link, `aria-live` status announcements, bilingual toggle, and UI state previews.
  - `workspace.css` — Mobile-first responsive styles with `:focus-visible`, 44px minimum touch targets, non-color-only status badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions, Limitations & Safeguards
1. **Independent informational platform:** Civic Help Setu is not affiliated with UGC, any university, Controller of Examinations, affiliated college, or government department. Nothing entered here is submitted externally, and no mark increase or grievance outcome is guaranteed.
2. **No live integration or invented values:** There is no live university result, application status, payment gateway, or refund API integration. No fee amounts, universal deadlines, helpline numbers, email addresses, or statutory SLAs are invented.
3. **Zero unnecessary personal data:** Users are explicitly warned not to enter passwords, OTPs, roll/seat/PRN/hall-ticket numbers, Aadhaar/PAN, bank details, or payment UTR numbers. Client-side redaction protects local drafts, logs, gap reports, and exports.
4. **Relationship to existing tools:** Leaves the existing checklist stub (`src/features/public-university-revaluation-application-result-status/`) and board-focused planner (`src/features/examRevaluationPlanner/`) untouched.
5. **Transparent edge-case disclosures:**
   - `src-edge-stale-odl` (`https://www.ignou.ac.in/`) carries `lastVerifiedDate: '2026-03-10'` relative to `2026-12-29` to visibly demonstrate `>180 days` stale detection.
   - `src-edge-missing-state` and `src-edge-missing-auton` transparently disclose unindexed calendars/fee sources without fabricating URLs.
   - `src-edge-conflict-demo`, `src-edge-expired-window` (`expiresOn: '2026-06-30'`), and `src-edge-live-unavailable` carry `dataKind: 'illustrative_edge_case'` to demonstrate conflict, expiry, and unavailable-status transparency.
6. **Local admin simulation:** The Administrator Maintenance Console operates strictly in browser `localStorage`; it does not mutate backend databases or repository files.

## Update & Maintenance Procedures
1. Review official HTTPS portal URLs, active semester/TEE revaluation circulars, and fee notices every **90–180 days**.
2. Update `lastVerifiedDate`, `expiresOn`, `dataStatus`, `cycleLabel`, and `WORKFLOW_META.ruleVersion` in `catalog.js` only after directly verifying against the official HTTPS portal.
3. Never delete caveats silently or guess replacement URLs — mark records as `stale`, `missing`, `conflicting`, `expired`, or `unavailable` with a plain-language disclosure.
4. Maintainers can preview calendar/fee updates and export an OWASP formula-safe audit CSV via **Local Admin Maintenance**, then submit verified updates to `catalog.js` through a pull request.

## Official Top-Level Portals Referenced (`2026-12-29`)
- University Grants Commission (UGC): `https://www.ugc.gov.in/`
- UGC e-Samadhaan: `https://samadhaan.ugc.ac.in/`
- University of Delhi Revaluation / Exam Branch: `https://exam.du.ac.in/exam/revaluation` and `https://exam.du.ac.in/`
- Banaras Hindu University (BHU): `https://www.bhu.ac.in/`
- IGNOU: `https://www.ignou.ac.in/`
- University of Mumbai Examination Portal: `https://mu.ac.in/examination` and `https://mu.ac.in/`
- Savitribai Phule Pune University (SPPU) Examination Portal: `https://www.unipune.ac.in/university_files/examination.htm`
- Anna University COE Portal: `https://coe1.annauniv.edu/` and `https://www.annauniv.edu/`
- Visvesvaraya Technological University (VTU): `https://vtu.ac.in/`
- CPGRAMS: `https://pgportal.gov.in/`
- Academic Bank of Credits (ABC): `https://www.abc.gov.in/`

## Verification Commands
```bash
npx vitest run src/features/universityExamRevaluationGrievanceWorkflow src/learn/LearnRoutes.test.jsx
npx eslint src/features/universityExamRevaluationGrievanceWorkflow src/learn/routes/university-exam-revaluation-grievance-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/universityExamRevaluationGrievanceWorkflow src/learn/routes/university-exam-revaluation-grievance-workflow.js
npm run build
```
