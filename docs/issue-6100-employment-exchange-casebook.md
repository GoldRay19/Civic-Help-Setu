# Employment Exchange Registration Renewal & Profile Correction Casebook (`#6100`)

## Overview
- **Issue**: `#6100` — `[NSOC26][level3][feature] Employment Exchange Registration Renewal and Profile Correction Casebook`
- **Route**: `/employment-exchange-registration-renewal` (existing route in `src/App.jsx` and existing discoverable entry in `src/components/Navbar.jsx` — **no duplicate page or route added**, zero edits to shared navigation/routing registries).
- **Host Page**: [`src/pages/EmploymentExchangeRenewalWorkspace.jsx`](../src/pages/EmploymentExchangeRenewalWorkspace.jsx)
- **Feature Module**: [`src/features/employmentExchangeCasebook/`](../src/features/employmentExchangeCasebook/)
- **Related Guide**: [`src/data/nsoc26-guides/employment-exchange-profile-renewal-correction.js`](../src/data/nsoc26-guides/employment-exchange-profile-renewal-correction.js) (ID `4839`, left untouched).

## Design & Scope Decisions

1. **No Duplicate Pages**: Instead of creating a new route alongside `EmploymentExchangeRenewalWorkspace`, the existing route was upgraded in place to render the modular `EmploymentExchangeCasebook`.
2. **Jurisdiction Separation**: Records are strictly separated into `national`, `state`, `district`, `municipal`, and `agency` levels (`catalog.js`, `casebookEngine.js`), with boundary validation (`validateJurisdictionBoundary`) to prevent treating one jurisdiction's note as another's rule.
3. **Provenance & Source Freshness**: Every source record models:
   - `issuingAuthority`, `jurisdictionLevel`, `jurisdictionName`
   - `sourceUrl` (validated HTTPS, official `.gov.in` / `.nic.in` domain check)
   - `publicationDate`, `effectiveDate`, `lastVerifiedAt`
   - `verificationStatus`, `sourceVersion`, `completeness`, `missingDetails`
   - `supersededBy`, `conflictsWith`, and `amendmentHistory`
   - Stale threshold: **`180` days** (`STALE_THRESHOLD_DAYS`). Stale, unverified, unavailable, incomplete, conflicting, and superseded records are always surfaced instead of hidden.
4. **Citizen vs Official Status Separation**: Every evidence/follow-up item entered by residents is stamped `sourceOrigin: 'user_entered'` and labelled **"User-entered update (not official status)"**. Exports explicitly include `isOfficialStatus: false` and `officialGuarantee: false`.
5. **Privacy & Data Minimization**: Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`) and adds employment-exchange-specific detection/redaction for OTPs, passwords, Aadhaar, PAN, EPIC, phone, email, IFSC, UPI, bank/long numeric IDs, and CSV formula injection (`privacy.js`). Sensitive values are redacted before saving local drafts, audit logs, and exports.
6. **Draft Recovery & Offline Resilience**: SSR-safe persistence (`storage.js`) saves redacted local drafts in `localStorage` with an in-memory fallback and offers explicit restore/discard recovery. Reuses `src/components/common/AsyncStatePanel.jsx` for loading, empty, error, and retry states, plus live offline detection.
7. **Permissions & Audit History**: Citizens have read-only access to public records. Local reviewer simulation (`ROLE_PERMISSIONS.reviewer`) validates reviewer notes (minimum 10 characters, no sensitive data), checks duplicate versions, appends to `amendmentHistory`, and records immutable redacted audit entries. All simulated reviews remain local to the browser.
8. **Accessibility & Multilingual-Ready Content**: Semantic landmarks, keyboard-navigable ARIA tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live` status updates, readable high-contrast theme variables, mobile responsive layout, reduced-motion compliance, print-only summary stylesheet, plain-language terminology glossary, and `MULTILINGUAL_LABELS` (`en` + `hi` scaffold with English fallback).

## Authoritative Sources Documented

| ID | Level | Authority | URL | Status Note |
| --- | --- | --- | --- | --- |
| `nat-ncs-portal` | National | Directorate General of Employment (DGE), MoLE | `https://www.ncs.gov.in/` | Verified (`v3.2`) |
| `nat-dge-framework` | National | Directorate General of Employment (DGE) | `https://dge.gov.in/` | Verified (`v2.1`) |
| `nat-services-discovery-v2` | National | National Informatics Centre (NIC) | `https://services.india.gov.in/` | Verified (`v2.0`, replaces `v1.0`) |
| `nat-services-discovery-v1` | National | National Informatics Centre (NIC) | `https://services.india.gov.in/` | Superseded (`v1.0`, kept for audit history) |
| `state-renewal-window-template` | State / UT | Respective State/UT Employment Department | `https://services.india.gov.in/` | Stale / Incomplete / Conflicting (verify per State/UT) |
| `district-counter-update-note` | District | District Employment Exchange Office | `https://www.india.gov.in/` | Conflicting / Incomplete (confirm locally) |
| `municipal-assisted-kiosk` | Municipal | Urban Local Body / Facilitation Centre | `https://www.india.gov.in/` | Unavailable / Incomplete (varies by ward) |
| `agency-labour-guidance` | Agency | Ministry of Labour & Employment | `https://labour.gov.in/` | Verified (`v1.0`) |

No live deadlines, exact fee amounts, phone numbers, personal records, or official status claims are fabricated.

## File Map

- `src/pages/EmploymentExchangeRenewalWorkspace.jsx` — Existing route wrapper mounting `EmploymentExchangeCasebook`.
- `src/features/employmentExchangeCasebook/catalog.js` — Provenance-rich source records, jurisdiction levels, glossary, checklist, multilingual labels, synthetic sample scenario.
- `src/features/employmentExchangeCasebook/privacy.js` — Shared `dataMinimization.js` wrapper, sensitive-data detector/redactor, reference masking, URL validation, CSV formula guard.
- `src/features/employmentExchangeCasebook/casebookEngine.js` — Freshness/conflict/staleness engine, validators, duplicate detectors, permission guards, audit log, amendment history, export builders.
- `src/features/employmentExchangeCasebook/storage.js` — SSR-safe redacted draft & audit persistence with memory fallback.
- `src/features/employmentExchangeCasebook/EmploymentExchangeCasebook.jsx` — Accessible tabbed UI.
- `src/features/employmentExchangeCasebook/casebook.css` — Theme-aware, responsive, print-ready styles.
- `src/features/employmentExchangeCasebook/*.test.{js,jsx}` — Unit, integration, and SSR tests.

## Out of Scope
- Impersonating any government authority or submitting live applications.
- Fetching or claiming live registration status, deadlines, fees, or job-offer guarantees.
- Legal or formal eligibility determinations.
- Storing real personal data, credentials, OTPs, passwords, or identity documents.

## Verification Commands

```bash
npx vitest run src/features/employmentExchangeCasebook src/data/nsoc26-guides/__tests__/employment-exchange-profile-renewal-correction.test.js
npx eslint src/features/employmentExchangeCasebook src/pages/EmploymentExchangeRenewalWorkspace.jsx
npm run lint:security
npm run contracts:check
npm run build
```

## Notes on Environment
- If `@testing-library/react` and `jsdom` are installed (e.g., via `npm ci` in CI), also run:
  `npx vitest run src/pages/EmploymentExchangeRenewalWorkspace.test.jsx`
  The refactored workspace preserves the exact heading, privacy notice text, `State or UT` label, 8 checkboxes, and `13%` progress value contract used by that suite.
