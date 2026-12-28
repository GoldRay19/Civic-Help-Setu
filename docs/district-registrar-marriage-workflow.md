# District Registrar Marriage Certificate Correction and Delayed Registration Workflow (`#6474`)

## Route & Conflict-Free Registration
- **URL:** `/learn/district-registrar-marriage-workflow`
- **Auto-discovered route file:** [`src/learn/routes/district-registrar-marriage-workflow.js`](../src/learn/routes/district-registrar-marriage-workflow.js)
  - Auto-discovered by `src/learn/LearnRoutes.jsx` (**zero edits** to `src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, shared locale JSON files, or existing `#4788` / `#503` marriage guides).
- **Cross-links to existing Civic Help Setu guides:**
  - `/guides/marriage-registration-correction` (`#4788`)
  - `/international-services` (`#3945`)
  - `/grievance-department-routing`

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/district-registrar-marriage-workflow.js` | Conflict-free auto-discovered route entry. |
| `src/features/districtRegistrarMarriageWorkflow/catalog.js` | Official HTTPS sources with jurisdiction, department, `lastVerifiedDate`, and freshness/availability flags; state/UT & district profiles (`DL`, `MH`, `TN`, `KA`, `KL`, `UP`, `GJ`, `WB`, `OTHER`); legal frameworks (`Hindu Marriage Act, 1955`, `Special Marriage Act, 1954`, state compulsory registration rules); document variations; escalation stages; and privacy-safe sample cases. |
| `src/features/districtRegistrarMarriageWorkflow/privacy.js` | HTTPS-only allowlisted URL validator, PII/credential/party-name detection & redaction, masked reference validation (`DL-****-412`), and CWE-1236 CSV formula neutralization. |
| `src/features/districtRegistrarMarriageWorkflow/engine.js` | Source freshness/staleness evaluator (`>90d` aging, `>180d` stale), state/district/workflow plan builder, clerical vs. substantive correction guard, preparation entry validator, and JSON/CSV exporters. |
| `src/features/districtRegistrarMarriageWorkflow/storage.js` | Versioned browser `localStorage` persistence (`chs_marriage_registrar_workflow_v1`) with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/districtRegistrarMarriageWorkflow/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy and statutory glossary. |
| `src/features/districtRegistrarMarriageWorkflow/DistrictRegistrarMarriageWorkflow.jsx` | Responsive, WCAG-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), keyboard tablist navigation, low-bandwidth/print mode, and source verification warnings. |
| `src/features/districtRegistrarMarriageWorkflow/PreparationTrackerPanel.jsx` | Local-only masked reference tracker separating `user_entered` (`officiallyConfirmed: false`) and `illustrative_sample` (`isIllustrativeSample: true`) records from official portals. |
| `src/features/districtRegistrarMarriageWorkflow/workspace.css` | Theme-aware responsive styles with high-contrast `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, and `@media print`. |

## Privacy & Non-Impersonation Safeguards
- Clearly states on every view and export that Civic Help Setu **does NOT submit marriage applications, process corrections, condone delays, verify eligibility, or retrieve live official status**.
- Blocks raw unmasked references and auto-redacts Aadhaar-like 12-digit numbers, PAN, passport-like tokens, emails, UPI IDs, phone numbers, OTP/PIN/passwords, bank/IFSC values, and labeled spouse/applicant/witness names before storing or exporting.
- Renders only allowlisted `https:` official government URLs (rejecting `http:`, `javascript:`, embedded credentials, IP literals, localhost, and URL shorteners).
- All illustrative samples use synthetic masked IDs (`DEMO-DL-****-412`, `DEMO-TN-****-208`) and are visibly labeled `Illustrative Sample · Not Official`.

## Official Source Verification Policy
- Reference snapshot date: `2026-12-28`.
- Review window: `90` days (aging notice) / `180` days (stale warning).
- Intentionally includes real-world freshness states so UI warnings are exercised and verifiable:
  - **Verified:** India Code (`indiacode.nic.in`), `services.india.gov.in`, `digilocker.gov.in`, `pgportal.gov.in`, `rtionline.gov.in`, `edistrict.delhigovt.nic.in`, `revenue.delhi.gov.in`, `igrmaharashtra.gov.in`, `portal.mcgm.gov.in`, `tnreginet.gov.in`, `kaveri.karnataka.gov.in`, `edistrict.kerala.gov.in`, `rgmwb.gov.in`.
  - **Jurisdiction overlap (`conflicting`):** `aaplesarkar.mahaonline.gov.in`.
  - **Pending check (`incomplete`):** `pearl.registration.kerala.gov.in` (`lastVerifiedDate: null`).
  - **Stale (`>180d`):** `igrsup.gov.in` (`2026-04-12`).
  - **Unavailable:** `enagar.gujarat.gov.in` (`2026-05-01`).

## Verification Commands
```bash
npx vitest run src/features/districtRegistrarMarriageWorkflow src/learn/LearnRoutes.test.jsx src/pages/MarriageRegistrationCorrectionGuide.test.jsx
npx eslint src/features/districtRegistrarMarriageWorkflow src/learn/routes/district-registrar-marriage-workflow.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtRegistrarMarriageWorkflow src/learn/routes/district-registrar-marriage-workflow.js
npm run build
```
