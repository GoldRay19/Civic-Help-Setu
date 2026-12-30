# Municipal Trade Licence Renewal, Inspection and Conditional Approval Tracker (`#6455`)

## Route & Zero-Conflict Structure
- **Auto-discovered route:** `/learn/municipal-trade-licence-tracker`
  - Registry file: [`src/learn/routes/municipal-trade-licence-tracker.js`](../src/learn/routes/municipal-trade-licence-tracker.js)
  - Auto-loaded by `src/learn/LearnRoutes.jsx` without modifying shared routing, navbar, or existing trade-licence pages (such as `/learn/municipal-trade-licence-renewal-calendar`).
- **Feature directory:** [`src/features/municipalTradeLicenceTracker/`](../src/features/municipalTradeLicenceTracker/)
  - `schema.js` — Schema constants (`SCHEMA_VERSION = 1`, `RULE_VERSION = '2026.12.1'`, `STALE_AFTER_DAYS = 180`, `LIVE_INTEGRATION = false`), real Gregorian ISO date validation, strict HTTPS `.gov.in` / `.nic.in` URL validation, profile validation, and deficiency item validation.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`); adds GSTIN, CIN, IFSC, bank/account number, Udyam, and trade-licence reference redaction, last-4 reference masking, upload-key stripping, and CSV formula-injection neutralization.
  - `catalog.js` — Official source-backed catalog covering Delhi (MCD), Maharashtra (BMC/MCGM), Karnataka (BBMP + Sakala), Tamil Nadu (GCC), Telangana (GHMC, marked outdated), Uttar Pradesh (e-NagarSewa, marked outdated), and explicit `other_unlisted` fallback (unavailable local schedule), plus Central supporting references (`services.india.gov.in`, `foscos.fssai.gov.in`, `udyamregistration.gov.in`, `pgportal.gov.in`). Includes 7 business categories, department scopes, workflow tracks, role-tagged documents, inspection items, 3 synthetic `illustrative_sample` scenarios, and plain-language glossary.
  - `engine.js` — Pure deterministic tracker engine for authority routing, business-category branching, conditional approval & NOC triggers, honest fee-factor references (`amountInr: null`), source freshness checks, renewal reminder milestones (`on_track`, `window_open`, `urgent`, `overdue`), traceable 4-level grievance ladder, privacy-safe draft text, and `.txt` / `.csv` / `.json` / `.ics` exports.
  - `storage.js` — SSR-safe `localStorage` persistence (`chs_municipal_trade_licence_tracker_v1`) with pre-save PII redaction, upload-key stripping, session-only privacy mode toggle, and corrupted-JSON recovery reporting.
  - `TrackerPanels.jsx` — Accessible tabbed UI reusing `EmptyState` from `src/components/common/AsyncStatePanel.jsx`.
  - `MunicipalTradeLicenceTracker.jsx` — Main workspace reusing `StandardPageHeader`, `LoadingState`, and `ErrorState`.
  - `workspace.css` — Mobile-first styles (`mtl-` prefix), `>=44px` touch targets, non-color-only status badges, dashed containers for stale/unavailable sources, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Honesty, Safety & Privacy Boundaries
- **No submission or eligibility claims:** `LIVE_INTEGRATION = false`. The tool does not submit licence applications, pay fees, file grievances, or certify legal/technical eligibility.
- **Explicit 3-role separation:** Every pathway step, document, and conditional check distinguishes `applicant_preparation`, `professional_certification`, and `municipal_authority`.
- **No invented flat fees or SLAs:** Fee references show statutory calculation factors (`carpet area`, `trade category`, `zone/road class`, `installed electric power`, `late renewal rule`) with `amountInr: null` and warn against generic "universal Rs. 500" myths. Missing schedules show *"Not specified by the linked official source."*
- **Traceable, visibly dated sources:** Every official record displays authority, jurisdiction, HTTPS `.gov.in`/`.nic.in` URL, effective date, last-verified date, and text freshness badge (`[VERIFIED]`, `[OUTDATED]`, `[INCOMPLETE]`, `[CONFLICTING]`, `[UNAVAILABLE]`).
- **Privacy-conscious local tracking:** References are masked to the last 4 alphanumeric characters; Aadhaar, PAN, GSTIN, CIN, IFSC, phone, email, Udyam, licence IDs, and secrets are automatically redacted; upload-like keys are stripped before storage; users can switch to session-only mode at any time.

## Privacy-Safe Sample Data (`illustrative_sample`)
Three synthetic scenarios ship with zero real addresses, names, phone numbers, emails, or docket IDs:
1. Neighbourhood Bakery Renewal (BBMP, Karnataka)
2. Retail Shop Deficiency Notice (MCD, Delhi)
3. Unlisted District / Unavailable Tariff Source Edge Case

## Verification Commands
```bash
npx vitest run src/features/municipalTradeLicenceTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalTradeLicenceTracker src/learn/routes/municipal-trade-licence-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalTradeLicenceTracker src/learn/routes/municipal-trade-licence-tracker.js
npm run build
```
