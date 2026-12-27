# Public Examination Result Revaluation and Answer Script Request Planner (#6096)

## Overview

Extends the existing `/guides/student-exam-revaluation` workflow (`src/pages/StudentExamRevaluationWorkflow.jsx`) with a modular, provenance-aware **Board-Specific Revaluation, Scrutiny & Answer Script Planner** (`src/features/examRevaluationPlanner/`) instead of creating a duplicate page or route.

Civic Help Setu is an independent civic-information platform. This module never represents itself as a government authority, submits applications, fabricates live fees/deadlines/contact details, predicts mark changes, or guarantees outcomes.

## Architecture & Files

| File | Responsibility |
| --- | --- |
| `src/features/examRevaluationPlanner/schemas.js` | Data model, constants (`national`, `state`, `agency_specific`, `district`, `institutional`), HTTPS/provenance validation, PII detection & redaction, duplicate detection, staleness/expiry/conflict health flags, non-destructive amendment snapshots, append-only audit log entries, and least-privilege role helpers. |
| `src/features/examRevaluationPlanner/catalog.js` | Seeded multi-tier reference records (CBSE, CISCE, MSBSHSE, DGE Tamil Nadu, WBCHSE, University of Delhi, IGNOU, regional office boundary, school/college exam cell), process comparison matrix, required/conditional/optional evidence checklist (including fee receipts & acknowledgements), plain-language glossary, and initial audit log. |
| `src/features/examRevaluationPlanner/i18n.js` | Multilingual-ready strings (`en`, `hi`, `bn`, `ta`) reusing `src/utils/languagePreference.js` with automatic English fallback. |
| `src/features/examRevaluationPlanner/storage.js` | Resilient on-device `localStorage` draft persistence/recovery with automatic redaction and corrupted/blocked storage handling. |
| `src/features/examRevaluationPlanner/engine.js` | Pure record filtering, single-authority-locked checklist generation, user-vs-official deadline/fee-reconciliation evaluation, role-gated create/amend workflows, and redacted printable/CSV/JSON summary builders. |
| `src/features/examRevaluationPlanner/planner.css` | Responsive, high-contrast, low-bandwidth, theme-aware, and print-friendly stylesheet reusing Civic Help Setu CSS custom properties. |
| `src/features/examRevaluationPlanner/ExamRevaluationPlannerSection.jsx` | Accessible React UI with keyboard-navigable tabs, offline/retry/loading/error/empty states, review-role sandbox, and cross-links. |
| `src/pages/StudentExamRevaluationWorkflow.jsx` | Extended existing page while preserving `GuideWorkspace` behavior and all existing tests. |
| `src/pages/Services.jsx` | Added discoverability link to `/guides/student-exam-revaluation` in the Services directory. |

## Reused Routes & Navigation

- **Existing route reused:** `/guides/student-exam-revaluation` (no changes to `src/App.jsx`).
- **Existing Navbar link reused:** already present in `src/components/Navbar.jsx` (no changes needed).
- **Cross-links:** `/student-support/exam-revaluation-inspection`, `/guides/student-exam-fee-refund`, and `/exam-accommodation-planner`.

## Official Reference Starting Points

All URLs are starting points only — residents must confirm the active exam-session circular directly with the named authority. No fees, live deadlines, or phone/email contacts are preloaded.

- Central Board of Secondary Education (CBSE): `https://www.cbse.gov.in/`
- Council for the Indian School Certificate Examinations (CISCE): `https://cisce.org/`
- Maharashtra State Board (MSBSHSE): `https://mahahsscboard.in/`
- Directorate of Government Examinations, Tamil Nadu (DGE): `https://www.dge.tn.gov.in/`
- West Bengal Council of Higher Secondary Education (WBCHSE): `https://wbchse.wb.gov.in/`
- University of Delhi Examination Branch: `https://exam.du.ac.in/exam/revaluation`
- Indira Gandhi National Open University (IGNOU): `https://www.ignou.ac.in/`
- Department of School Education & Literacy (MoE): `https://dsel.education.gov.in/`
- DigiLocker (issued documents reference): `https://www.digilocker.gov.in/`

## Maintenance Checklist

- Re-verify seeded official portal URLs before each annual exam cycle and update `lastVerifiedAt` / `sourceExpiresAt` via non-destructive amendment so prior versions stay preserved in `amendmentHistory`.
- Resolve `conflicting`, `stale`, `incomplete`, and `unavailable` records only after checking primary authority circulars.
- Keep sample data, fixtures, and audit logs strictly free of real personal data, roll numbers, credentials, or payment details.

## Verification

Run the focused checks:

```bash
npx vitest run src/features/examRevaluationPlanner/ src/pages/StudentExamRevaluationWorkflow.test.jsx src/pages/Services.test.jsx
npx eslint src/features/examRevaluationPlanner/ src/pages/StudentExamRevaluationWorkflow.jsx src/pages/Services.jsx
npm run lint:security
npm run build
```
