# Public Employment Guarantee Job Card and Wage Delay Resolution Guide (`#7299`)

An independent, jurisdiction-aware, responsive, accessible, offline-first civic workflow covering **job-card issuance & correction**, **work demand & unemployment allowance**, **muster-roll (e-MR) verification**, **wage delay & 0.05%/day delay compensation**, **social audit & Ombudsperson channels**, and **administrator source maintenance**.

## Scope & Safeguards

- **Independent informational platform only.** Civic Help Setu is **not** affiliated with the Ministry of Rural Development (MoRD), any State Rural Development / Panchayati Raj Department, Social Audit Unit (SAU), or District Ombudsperson.
- **No live status integration.** This tool never claims live Job Card, Muster Roll, FTO, PFMS, or grievance lookup, does not file official applications, and cannot guarantee outcomes.
- **Data minimization & privacy.** No `<input type="file">` exists anywhere in the workflow. Local notes and administrator staged review notes are redacted for Aadhaar, PAN, Voter ID, phone numbers, email addresses, IFSC, UPI handles, bank account numbers, full Job Card IDs, OTP/PIN mentions, and worker/address cues before saving locally or exporting. All CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).

## Zero-Conflict File Map

- **Route**: `/learn/public-employment-guarantee-job-card-wage-delay-guide` (auto-discovered via `src/learn/LearnRoutes.jsx` — zero edits to `src/App.jsx` or shared registries).
- **Existing related tools** (untouched, cross-linked):
  - `/mgnrega-evidence` (and `/wage-delay-evidence`)
  - `/learn/social-audit-finding-follow-up-corrective-action-register` (`#6952`)

| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-employment-guarantee-job-card-wage-delay-guide.js` | Auto-discovered Learn route entry |
| `src/features/publicEmploymentGuaranteeGuide/schema.js` | Enums, strict HTTPS `.gov.in`/`.nic.in` allowlist, ISO date parser, selection/estimator/admin-draft validators |
| `src/features/publicEmploymentGuaranteeGuide/privacy.js` | Sensitive data detection & redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), reference masking, CSV formula neutralization |
| `src/features/publicEmploymentGuaranteeGuide/storage.js` | SSR-safe, privacy-guarded `localStorage` persistence with in-memory fallback and explicit clear |
| `src/features/publicEmploymentGuaranteeGuide/catalog.js` | Separated authoritative source registry, statutory transition note (VB-G RAM G Act 2025 vs superseded MGNREGA 2005), state profiles, workflow tracks, evidence/verification checklists, escalation ladder, glossary, and fictional demo scenarios |
| `src/features/publicEmploymentGuaranteeGuide/engine.js` | Pure routing, freshness evaluation, household/track checklist branching, 15-day work-demand & 0.05%/day wage-delay estimators, admin SLA summary, and redacted plain-text / CSV builders |
| `src/features/publicEmploymentGuaranteeGuide/translations.js` | English (`en` reviewed), Hindi (`hi` draft), and Marathi (`mr` draft) UI labels |
| `src/features/publicEmploymentGuaranteeGuide/GuidePanels.jsx` | Accessible panels including Citizen tabs and Administrator Data Maintenance workspace |
| `src/features/publicEmploymentGuaranteeGuide/PublicEmploymentGuaranteeGuide.jsx` | Main workspace with keyboard ARIA tabs, offline banner, loading/empty/error/ready states, demo loader, print, and clear local data |
| `src/features/publicEmploymentGuaranteeGuide/workspace.css` | Responsive mobile-first, focus-visible, reduced-motion, and `@media print` styles |
| `src/features/publicEmploymentGuaranteeGuide/*.test.{js,jsx}` | Unit, schema/privacy, UI interaction, and SSR tests |

## Assumptions & Data Transparency

1. **Statutory transition**: PIB releases confirm the **VB-G RAM G Act, 2025** came into force nationwide on **1 July 2026**, replacing **MGNREGA, 2005** (kept in `AUTHORITATIVE_SOURCES` with `dataQuality: 'superseded'` and `supersededBy: 'src-vbg-ramg-act-2025'`). Reported continuity includes existing job-card validity, 125 days/FY statutory guarantee, weekly / max 15-day wage disbursement from muster-roll closure, 0.05%/day delay compensation from day 16, and unemployment allowance.
2. **State & fee gaps**: Unverified state circulars (`tamil_nadu`, `odisha`, `maharashtra`), conflicting secondary summaries (`rajasthan` legacy top-up days), outdated pre-transition guidelines (`src-ombudsperson-guidelines`), expired prior-year wage notifications (`src-annual-wage-rate-notification`), and unavailable allowlisted state URLs (`andhra_pradesh` SSAAT) are surfaced transparently rather than invented.
3. **Indicative estimators**: Both the 15-day work-demand estimator and the 0.05%/day wage-delay estimator are indicative calendar-day tools. They do not verify live FTO/PFMS timestamps, holidays, or Bank/APBS rejections. Daily wage rates are intentionally NOT hard-coded.
4. **Administrator maintenance scope**: The Data Maintenance (Admin) tab stages review statuses and JSON/CSV correction drafts strictly in browser storage with no live backend write API.
5. **Translation status**: Hindi and Marathi labels are unreviewed summary drafts; official Gazette wording governs.

## Source Update & Maintenance Process

1. Verify changed laws, circulars, wage-rate notifications, or portal URLs directly on an official `.gov.in` or `.nic.in` domain.
2. Add new official hostnames to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after verification.
3. Preserve superseded statutes/circulars by setting `dataQuality: 'superseded'` and `supersededBy: '<replacement-id>'`.
4. Update `lastVerifiedDate` (`YYYY-MM-DD`) **only** for records verified during that review cycle; leave unverified state dates as `null`.
5. Run the test suite, lint, security lint, and production build before opening a PR:

```bash
npx vitest run src/features/publicEmploymentGuaranteeGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicEmploymentGuaranteeGuide src/learn/routes/public-employment-guarantee-job-card-wage-delay-guide.js
npm run lint:security
npm run build
```
