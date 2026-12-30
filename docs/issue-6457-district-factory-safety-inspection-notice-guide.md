# District Factory Safety Inspection Notice and Worker Complaint Escalation Guide (`#6457`)

- **Issue:** `#6457` — `[NSOC26][level3][feature] District Factory Safety Inspection Notice and Worker Complaint Escalation Guide`
- **Route:** `/learn/district-factory-safety-inspection-notice-guide`
- **Route module:** `src/learn/routes/district-factory-safety-inspection-notice-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx`)
- **Feature directory:** `src/features/districtFactorySafetyGuide/`

## Overview

Provides an accessible, responsive, plain-language reference for both **workers** and **establishments** covering:

1. **Authority Router (`Authority Router` tab):** Routes across State/UT, optional District/Industrial Belt, Central vs State vs Contract-Worker sphere, and concern type (safety hazard, inspection notice reply, off-site chemical/pollution, accident/dangerous occurrence, wage/retaliation escalation, and child/adolescent labour). Includes a non-substituting `Other State / UT` fallback directing citizens to official `.gov.in` / `.nic.in` directories.
2. **Inspection Notices (`Inspection Notices` tab):** Plain-language explanations tailored to worker vs establishment views for routine/risk-based notices, improvement notices, prohibition/stop-work orders, accident inquiry notices, lifting/pressure-vessel notices, and hazardous-process/MAH notices, with category filter, search, and empty-state reset.
3. **Statutory Safety Records (`Safety Records` tab):** Searchable reference for factory licences/layout plans, Safety Committee minutes, hoist/lift/pressure-vessel test certificates, medical examination registers, accident/near-miss registers, and MSDS / On-Site Emergency Plans — including access and privacy boundaries.
4. **Confidential Reporting (`Confidential Reporting` tab):** Explains statutory source non-disclosure (OSHWC Code Sec. 39(3) / Factories Act Sec. 118A overriding RTI), RTI Act Sec. 8(1)(g), DoPT/CVC restrictions on unverified anonymous complaints, employer notification in personal wage claims, and Whistle Blowers Protection Act, 2014 scope limits — plus a safe-vs-avoid evidence matrix.
5. **Status Milestones & Local Reference Tracker (`Milestones & Tracker` tab):** 5-stage milestone guide paired with a local-only (`localStorage`, SSR-safe) reference tracker that blocks PII, complainant identity markers, bad dates, and unsafe promises; provides privacy-safe sample records and CWE-1236-safe, PII-redacted CSV export.

## Source Provenance & Freshness Policy

- Every official source URL in `catalog.js` is validated against `ALLOWED_AUTHORITY_HOSTS` and strict `https://` (`isSafeAuthorityUrl`). Non-allowlisted or missing URLs are suppressed rather than rendered.
- `lastVerifiedDate` values preserve recorded verification checks in this repository and are **never bumped without re-checking the live official portal**. Sources without a recorded check date display `Verification date not recorded`.
- Freshness thresholds:
  - **Fresh:** `< 90` days since recorded check
  - **Aging:** `90–179` days
  - **Stale:** `≥ 180` days (e.g., `KSPCB` last checked `2026-05-12`)
  - **Missing / Invalid / Unavailable:** explicitly flagged with warnings

## Privacy & Non-Overclaim Boundaries

- No user-entered reference or form value is sent over the network.
- No names, phone numbers, Aadhaar, PAN, IFSC, UPI, OTPs, emails, bank accounts, employee IDs, or UAN numbers are accepted into local reference notes (`scanSensitiveInput` / `redactSensitiveText`).
- Does **not** submit complaints or compliance replies, verify legal eligibility, connect to live government status systems, or promise anonymity or enforcement outcomes (`promisesSubmission: false`, `verifiesEligibility: false`, `promisesAnonymity: false`, `promisesEnforcementOutcome: false`).
- Sample entries (`PRIVACY_SAFE_SAMPLE_NOTES`) are explicitly tagged `[Sample — Privacy-Safe]` with synthetic IDs (`SAMPLE-DISH-2026-104`, `SAMPLE-SS-2026-089`).

## Verification

```bash
npx vitest run src/features/districtFactorySafetyGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/districtFactorySafetyGuide src/learn/routes/district-factory-safety-inspection-notice-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/districtFactorySafetyGuide src/learn/routes/district-factory-safety-inspection-notice-guide.js
npm run contracts:check
npm run build
```
