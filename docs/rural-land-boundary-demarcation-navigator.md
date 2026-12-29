# Rural Land Boundary Demarcation and Survey Objection Navigator (#7276)

## Overview
An independent, responsive, WCAG-accessible civic-information workflow at `/learn/rural-land-boundary-demarcation-navigator` that helps citizens:
1. Identify state revenue/survey offices, local demarcation terminology (`Hadbandi / Seemankan / Mojni / Phodi / FMB / Seemagyan / Mapni`), and statutory frameworks across UP, MH, KA, TN, MP, RJ, GJ, plus an explicit `OTHER` fallback that never fabricates local rules.
2. Locate official Record of Rights extracts, village cadastral maps, mutation histories, panchnama/measurement sheets, and SVAMITVA abadi property cards — every entry linked to an allowlisted HTTPS source with jurisdiction and `lastVerifiedDate`.
3. Prepare boundary evidence checklists tailored to the selected scenario and record/notice condition, alongside plain-language hearing-day questions.
4. Review verified statutory escalation timelines **only where confirmed** (missing/unavailable/conflicting values are disclosed transparently) with an optional illustrative calendar-date estimator.
5. Keep optional redacted preparation notes locally in the browser (`localStorage` with SSR/private-mode memory fallback) and preview/export safe TXT, JSON, or CSV summaries.

## Non-Duplication & Zero-Conflict Plugin Layout
Existing companion Learn modules checked before implementation:
- `/learn/land-survey-boundary-notice-workspace` (`#5492`)
- `/learn/4285-land-record-mutation-audit-workspace` (`#4285`)
- `/learn/land-acquisition-planner` (`#4337`)
- `/learn/public-land-encroachment-record-lookup` (`#6953`)
- `/learn/forest-rights-claim-status-gram-sabha-guide` (`#7319`)

This feature adds **15 standalone files** under `src/learn/routes/rural-land-boundary-demarcation-navigator.js`, `src/features/ruralLandBoundaryDemarcation/`, and `docs/rural-land-boundary-demarcation-navigator.md` with **zero edits** to `src/App.jsx` or any shared registry.

## Assumptions & Explicit Safeguards
- **No government affiliation or live filing**: Civic Help Setu does not submit demarcation applications, connect to live Bhulekh/RCMS/e-Mojni APIs, determine legal title or boundaries, or guarantee outcomes.
- **No invented fees or timelines**: State/area-based measurement fees and unverified appeal/SLA periods are marked `missing` or `unavailable`.
- **Freshness thresholds** (relative to reference date `2026-12-29`):
  - `<= 90 days`: `verified`
  - `91–180 days`: `aging`
  - `181–365 days`: `stale`
  - `> 365 days`: `expired`
  - Non-HTTPS / unallowlisted URLs or invalid dates: `missing`
  - Conflicting disclosures or future verification dates: `conflicting`
  - Unlisted jurisdictions / unavailable portals: `unavailable`
- **Privacy minimization**: Approximate coordinates are optional and capped at 3 decimal places (~110 m). Sensitive patterns (Aadhaar-like numbers, PAN, email, UPI, phone, 4+ decimal GPS, OTP/secret, bank/IFSC, labeled private names) are redacted automatically before local storage and export.

## Verified Statutory Timelines Included
- **Uttar Pradesh** (`UP Revenue Code, 2006`, Sec. 24): 3-month disposal target (`Sec. 24(3)`, "as far as possible") and 30-day appeal to Divisional Commissioner (`Sec. 24(4)`).
- **Maharashtra** (`MLRC, 1966`, Sec. 138(4)): 1-year civil suit window after boundary settlement/ejectment. Departmental appeal/e-Mojni SLA explicitly marked `missing`.
- **Karnataka** (`KLRA, 1964`, Sec. 51): 60-day first appeal and 90-day second appeal against original revenue orders.
- **Tamil Nadu** (`TN Survey & Boundaries Act, 1923`, Sec. 11–12): 1-month appeal from service of notice (excluding certified-copy time).
- **Madhya Pradesh** (`MPLRC, 1959`, Sec. 129(5)): 45-day application to SDO from confirmation of demarcation report or date of knowledge, whichever is later.
- **Rajasthan** (`Rajasthan Land Revenue Act, 1956`, Sec. 111 & 128): 3-month dispossession lookback for summary inquiry; appeal deadline explicitly marked `missing`.
- **Gujarat** (`BLRC, 1879`, Sec. 120–121): Arbitration & settlement references; appeal deadline explicitly marked `missing`.

## Data-Update Process
1. Open each official HTTPS source over TLS and confirm its hostname matches `ALLOWED_OFFICIAL_HOSTS` in `src/features/ruralLandBoundaryDemarcation/privacy.js`.
2. Check current statutory amendments, Gazette notifications, official fee schedules, and appellate forum rules.
3. Update `url`, `publicationDate` (only if stated on source), `lastVerifiedDate` (`YYYY-MM-DD`), and `catalogStatus` in `src/features/ruralLandBoundaryDemarcation/catalog.js`.
4. Run tests, lint, security lint, and production build before merging.

## Verification Commands
```bash
npx vitest run src/features/ruralLandBoundaryDemarcation src/learn/LearnRoutes.test.jsx
npx eslint src/features/ruralLandBoundaryDemarcation src/learn/routes/rural-land-boundary-demarcation-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/ruralLandBoundaryDemarcation src/learn/routes/rural-land-boundary-demarcation-navigator.js
npm run build
```
