# Government Scholarship Bank Rejection & Beneficiary Detail Correction Navigator (`#6098`)

## Route & Conflict-Free Registration
- **URL:** `/learn/scholarship-bank-rejection-correction-navigator`
- **Auto-discovered route file:** [`src/learn/routes/scholarship-bank-rejection-correction-navigator.js`](../src/learn/routes/scholarship-bank-rejection-correction-navigator.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` (no edits to `src/App.jsx`, `src/components/Navbar.jsx`, or shared locale files).
- **Cross-links to existing scholarship tools (zero duplication):**
  - `/scholarship-payment-troubleshooter`
  - `/scholarship-bank-seeding-status-enquiry-guide`
  - `/student-support/bank-dbt-readiness`
  - `/learn/scholarship-bank-account-seeding`
  - `/learn/scholarship-payment-reconciliation`
  - `/learn/public-school-scholarship-fee-waiver-comparison`

## Module Structure
| File | Responsibility |
| --- | --- |
| `src/learn/routes/scholarship-bank-rejection-correction-navigator.js` | Conflict-free route entry loaded by `LearnRoutes.jsx`. |
| `src/features/scholarshipBankRejectionNavigator/catalog.js` | Jurisdiction-separated, versioned rules (`national`, `state`, `district`, `municipal`, `agency`), checklist items, official portal links, and cross-links. |
| `src/features/scholarshipBankRejectionNavigator/translations.js` | Multilingual-ready copy (`en`, `hi`), status labels, and plain-language glossary separating verified source summaries from general guidance. |
| `src/features/scholarshipBankRejectionNavigator/privacy.js` | PII detection/redaction, masked reference validation, HTTPS-only URL guard, CSV formula neutralization, and log redaction helper. |
| `src/features/scholarshipBankRejectionNavigator/engine.js` | Freshness/staleness detection (>180 days), schema validation, duplicate detection, conflict/health flags, bank-vs-eligibility triage, role-gated review transitions, immutable amendments, evidence chronology validation, and printable/JSON/CSV exports. |
| `src/features/scholarshipBankRejectionNavigator/storage.js` | Versioned browser `localStorage` draft persistence with corrupt-payload recovery and SSR/private-mode memory fallback. |
| `src/features/scholarshipBankRejectionNavigator/ScholarshipBankRejectionNavigator.jsx` | Accessible, responsive React workspace with keyboard tablist navigation, offline/loading/empty/error/retry states, low-bandwidth mode, and print support. |
| `src/features/scholarshipBankRejectionNavigator/navigator.css` | Theme-aware CSS reusing Civic Help Setu design tokens, high-contrast focus outlines, reduced-motion support, and `@media print` styling. |

## Dependencies
No new runtime or dev dependencies were added. Uses existing React 19, `react-router-dom`, and repository CSS custom properties.

## Official Sources Registry
| Portal | URL | Jurisdiction Scope |
| --- | --- | --- |
| National Scholarship Portal | `https://scholarships.gov.in/` | National |
| Public Financial Management System (PFMS) | `https://pfms.nic.in/` | National |
| DBT Bharat | `https://dbtbharat.gov.in/` | National |
| RBI Complaint Management System (CMS) | `https://cms.rbi.org.in/` | Bank / Agency |
| NPCI Official Website | `https://www.npci.org.in/` | Payment routing agency |
| CPGRAMS Official Grievance Portal | `https://pgportal.gov.in/` | National / grievance escalation |
| MahaDBT Portal (example state record) | `https://mahadbt.maharashtra.gov.in/` | State (flagged conflicting pending circular mapping) |
| UP Scholarship Portal (example state record) | `https://scholarship.up.gov.in/` | State (flagged stale >180 days) |
| SSP Karnataka Portal (example state record) | `https://ssp.postmatric.karnataka.gov.in/` | State (flagged incomplete pending effective date) |

## Governance, Provenance & Privacy Safeguards
1. **No official impersonation:** Every screen, triage output, and exported summary explicitly states that Civic Help Setu is an independent civic-information platform and cannot check live status, make eligibility decisions, or guarantee payment.
2. **Strict user-entered vs official separation:** User notes, checklist progress, and chronology entries carry `origin: 'user_entered'` and `officiallyConfirmed: false` and are segregated in both the UI and JSON/text exports.
3. **Data minimization:** Passwords, OTPs, PINs, PANs, Aadhaar-like 12-digit numbers, long bank account numbers, card numbers, emails, phone numbers, and UPI IDs are automatically redacted prior to storage or logging.
4. **Role-gated editorial actions:** `viewer` (read-only), `reviewer` (flagging & reviewer notes), and `maintainer` (marking verified & publishing versioned amendments).
5. **Immutable amendment history:** Superseded versions remain preserved with `supersededById` links and append-only `changeHistory[]`.

## Maintenance Procedures
- **Re-verification cycle:** Review records at least every **180 days** (`STALE_AFTER_DAYS`). Only update `lastVerifiedAt` after checking the live official HTTPS portal.
- **Amending rules:** Use `applyRecordAmendment()` in `engine.js` rather than overwriting records in place so `supersedesId`, `supersededById`, and `changeHistory` remain auditable.
- **Adding a locale:** Copy the `en` block in `translations.js` under a new language key and add it to `SUPPORTED_LOCALES`.
- **Conflict/unavailable records:** Keep baseline guidance visible and explicitly flagged (`conflicting`, `unavailable`, `incomplete`, `stale`, `unverified`) rather than silently removing records.

## Verification Commands
```bash
npx vitest run src/features/scholarshipBankRejectionNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/scholarshipBankRejectionNavigator src/learn/routes/scholarship-bank-rejection-correction-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/scholarshipBankRejectionNavigator src/learn/routes/scholarship-bank-rejection-correction-navigator.js
npm run build
```
