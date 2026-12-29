# State Scholarship Renewal, Attendance Exception and Institution Verification Workbench (`#6440`)

## Route & Conflict-Free Registration
- **URL:** `/learn/state-scholarship-renewal-attendance-workbench`
- **Auto-discovered route file:** [`src/learn/routes/state-scholarship-renewal-attendance-workbench.js`](../src/learn/routes/state-scholarship-renewal-attendance-workbench.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` (zero edits to `src/App.jsx`, `Navbar.jsx`, or shared files).
- **Cross-links to existing Civic Help Setu scholarship tools (read-only references):**
  - `/learn/district-scholarship-renewal-portal-checklist`
  - `/learn/national-scholarship-portal-institute-verification-pending`
  - `/learn/government-scholarship-rejection-correction-checklist`
  - `/learn/scholarship-bank-rejection-correction-navigator`
  - `/learn/scholarship-payment-reconciliation`
  - `/government-scholarship-renewal-deadline-missing-documents`

## Scope & Files Added
| File | Responsibility |
| --- | --- |
| `src/learn/routes/state-scholarship-renewal-attendance-workbench.js` | Conflict-free route registration entry. |
| `src/features/stateScholarshipRenewalWorkbench/catalog.js` | Multi-scheme, multi-state, multi-department official portal catalog, checklists across 5 tracks, L1–L5 escalation ladders, glossary, cross-links, and non-PII synthetic sample cases. |
| `src/features/stateScholarshipRenewalWorkbench/schemas.js` | Schema validators for scheme records, sources, escalation steps, attendance inputs, chronology entries, and draft normalization. |
| `src/features/stateScholarshipRenewalWorkbench/privacy.js` | PII detection/redaction, masked-reference check, HTTPS official-domain URL guard, CSV formula neutralization, and log redaction helper. |
| `src/features/stateScholarshipRenewalWorkbench/engine.js` | Freshness evaluator (>180d stale threshold + unavailable/conflicting/unverified/superseded flags), multi-axis filtering, informational attendance shortfall math, advisory workflow triage, checklist progress, chronology checks, and segregated text/JSON/CSV exporters. |
| `src/features/stateScholarshipRenewalWorkbench/storage.js` | Versioned `localStorage` draft storage with corrupt-payload recovery, session-only mode, and SSR/private-mode memory fallback. |
| `src/features/stateScholarshipRenewalWorkbench/WorkbenchPanels.jsx` | Modular accessible UI panels for all six tabs. |
| `src/features/stateScholarshipRenewalWorkbench/StateScholarshipRenewalWorkbench.jsx` | Main workbench shell with keyboard-navigable WAI-ARIA `tablist`, live region, offline/loading/error/retry states, low-bandwidth mode, session-only toggle, and PII alerts. |
| `src/features/stateScholarshipRenewalWorkbench/workbench.css` | Theme-aware, responsive CSS with focus outlines, reduced-motion, low-bandwidth, and print styles. |
| `src/features/stateScholarshipRenewalWorkbench/*.test.{js,jsx}` | Unit, edge-case, privacy, accessibility, stale/unavailable source, and SSR test suites. |

## Official Sources & Freshness Register
| Portal / Agency | Official URL | Jurisdiction | Snapshot Status (`2026-12-29`) |
| --- | --- | --- | --- |
| National Scholarship Portal (NSP) | `https://scholarships.gov.in/` | National | `current` (`2026-12-29`) |
| PFMS | `https://pfms.nic.in/` | National | `current` (`2026-12-29`) |
| DBT Bharat | `https://dbtbharat.gov.in/` | National | `current` (`2026-12-29`) |
| UIDAI Bank Seeding Status | `https://myaadhaar.uidai.gov.in/bank-seeding-status` | National | `current` (`2026-12-29`) |
| NPCI BASE | `https://www.npci.org.in/` | National (Payment Routing Agency) | `current` (`2026-12-29`) |
| RBI Complaint Management System (CMS) | `https://cms.rbi.org.in/` | National (Banks & Payment Participants; helpline `14440`) | `current` (`2026-12-29`) |
| CPGRAMS | `https://pgportal.gov.in/` | National & participating States | `current` (`2026-12-29`) |
| myScheme | `https://www.myscheme.gov.in/` | National & States/UTs | `current` (`2026-12-29`) |
| MahaDBT | `https://mahadbt.maharashtra.gov.in/` | State of Maharashtra | `current` (`2026-12-29`) |
| Karnataka SSP | `https://ssp.karnataka.gov.in/` | State of Karnataka (helpdesk `1902`) | `current` (`2026-12-29`) |
| UP Scholarship Portal | `https://scholarship.up.gov.in/` | State of Uttar Pradesh | `stale` (`2026-04-10`, >180 days) |
| Bihar PMS Portal | `https://pmsonline.bihar.gov.in/` | State of Bihar | `unavailable` (`2026-09-15`, cycle PDF pending) |
| Odisha State Scholarship Portal | `https://scholarship.odisha.gov.in/` | State of Odisha | `conflicting` (`2026-11-20`, overlapping circular flag) |
| Telangana ePASS Portal | `https://telanganaepass.cgg.gov.in/` | State of Telangana | `unverified` (`lastVerifiedAt: null`) |

Every academic-year closing date is intentionally deferred to the live official portal circular rather than hardcoded.

## Synthetic Sample Data (No Real Personal Data)
All three built-in sample scenarios in `catalog.js` (`SYNTHETIC_SAMPLE_CASES`) use invented aliases (`SAMPLE-NSP-ATT-104`, `SAMPLE-MH-DBT-209`, `SAMPLE-UP-SCR-315`) and synthetic district labels (`Example District North/West/East (Synthetic)`). Zero real names, Aadhaar/OTR numbers, bank accounts, emails, or phone numbers are included.

## Privacy, Accessibility & Non-Goals
- **No submission or eligibility claims:** Prominent disclaimer on the hero banner, triage panel, attendance calculator, and every exported summary states Civic Help Setu does not submit applications, check live status, verify legal/technical eligibility, or approve attendance condonation.
- **Privacy by default:** Aadhaar / 14-digit OTR, PAN, bank account numbers, payment cards, phones, emails, UPI IDs, OTPs, passwords, and identity doc numbers are redacted before storing or exporting. Optional **Session-only** mode disables `localStorage`.
- **Segregated exports:** JSON and text summaries explicitly separate `official_source_reference` from `user_entered` data. CSV exports neutralize spreadsheet formulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Accessibility:** Skip link, single `<h1>`, WAI-ARIA `tablist` with roving keyboard navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), polite live announcements, high-contrast focus outlines, text + badge status indicators (never color alone), responsive mobile layouts, low-bandwidth mode, reduced-motion, and print styles.

## Maintenance
- Re-verify scheme rules against live official HTTPS portals at least every **180 days** (`STALE_AFTER_DAYS`).
- Keep `unavailable`, `conflicting`, `stale`, and `unverified` records visible with explicit warnings rather than silently removing guidance.
- To add another state or department scheme, append a validated record to `SCHEME_CATALOG` in `catalog.js` and run the schema test suite.

## Verification Commands
```bash
npx vitest run src/features/stateScholarshipRenewalWorkbench src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateScholarshipRenewalWorkbench src/learn/routes/state-scholarship-renewal-attendance-workbench.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateScholarshipRenewalWorkbench src/learn/routes/state-scholarship-renewal-attendance-workbench.js
npm run build
```
