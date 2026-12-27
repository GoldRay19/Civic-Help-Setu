# Public Playground Safety Inspection & Repair Accountability Tracker (#6089)

## Overview
An independent civic-information workspace that helps residents organise privacy-safe playground equipment defect records, link inspection records and repair work orders, confirm closure evidence, inspect source freshness/amendments, and review jurisdiction-specific requirements without combining rules from different authorities.

- **Auto-registered route**: `/learn/public-playground-safety-accountability-tracker` (`src/learn/routes/public-playground-safety-accountability-tracker.js`)
- **Feature directory**: `src/features/playgroundSafetyAccountability/`
  - `catalog.js` — Authority boundaries, official HTTPS source records with amendment histories, jurisdiction-scoped required vs optional evidence checklists, plain-language workflow steps, glossary, and synthetic demonstration records.
  - `translations.js` — Multilingual-ready UI strings (`en`, `hi`, `mr`).
  - `accountabilityEngine.js` — Pure domain validation, privacy/PII/emergency guards, duplicate detection, source freshness evaluation, amendment logging, role-gated lifecycle state machine, and redacted printable summary generation.
  - `storage.js` — Local-only persistence and draft recovery (`chs_playground_safety_accountability_v1`) with automatic in-memory fallback for SSR/private contexts and corrupt-storage reset handling.
  - `AccountabilityTracker.jsx` & `tracker.css` — Accessible, mobile-responsive, low-bandwidth, print-ready React workspace.
  - `accountabilityEngine.test.js`, `AccountabilityTracker.test.jsx`, `AccountabilityTracker.ssr.test.jsx` — Unit, integration, and SSR/route-registry tests.

## Relationship to Existing Pages (No Duplication)
- Reuses `PUBLIC_PARKS_DIRECTORY` (`src/data/publicParksDirectoryData.js`), `sanitizeParkText`, `validateParkZeroPii`, and `verifyParkSourceProvenance` (`src/services/parkMaintenanceScheduleService.js`), `EQUIPMENT_CATEGORIES`, `CHILD_SAFETY_INSTRUCTION`, and `PRIVACY_BOUNDARY_NOTICE` (`src/services/parkEquipmentRepairService.js`), and `inspectStringForPII` (`src/services/piiLeakageGuardService.js`).
- Complements and links directly to:
  - `/public-playground-equipment-safety-report` (single-report drafting planner)
  - `/park-equipment-repair` (lightweight 3-state park equipment reporting board)
- Uses the repository's auto-discovered `src/learn/routes/*.js` registry so no shared routing or navigation files need to be modified.

## Data Sources & Status Integrity
- Only HTTPS URLs under allowlisted `.gov.in` / `.nic.in` domains are accepted (`isOfficialHttpsUrl`): `cpwd.gov.in`, `mohua.gov.in`, `services.india.gov.in`, `www.india.gov.in`, `horticulture.karnataka.gov.in`, `bbmp.gov.in`, `www.ndmc.gov.in`, `ndmc.gov.in`, and `pgportal.gov.in`.
- Every source carries `issuingAuthority`, `jurisdictionId`, `jurisdictionLevel`, `sourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `staleAfterDays`, `version`, `verificationStatus`, and `amendmentHistory`.
- Statuses include `verified`, `stale`, `superseded`, `conflicting`, `incomplete`, and `unavailable`. Amendments append to `amendmentHistory` instead of silently overwriting prior entries.
- Baseline case records are explicitly tagged `isSyntheticExample: true` (`origin: 'synthetic_example'`). Citizen submissions are tagged `origin: 'user_entered'` and are never displayed as live official case status.
- No live municipal API or official ticket filing integration is connected; this tool never fabricates SLA deadlines, fees, notification numbers, or contact details.

## Privacy & Safety Boundaries
- Rejects Aadhaar, PAN, OTPs, passwords, bank account/IFSC details, phone numbers, email addresses, child names/ages/schools, image/media filenames, and base64 payloads.
- Detects active injury/emergency terms (e.g., `bleeding`, `electrocuted`, `injured child`) and redirects users to call `112` without storing details.
- Exports and printable summaries apply `redactSensitiveText` defensively.
- All records in fixtures and tests are synthetic with zero personal data or credentials.

## Verification
```bash
npx vitest run src/features/playgroundSafetyAccountability/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/playgroundSafetyAccountability/ src/learn/routes/public-playground-safety-accountability-tracker.js
npm run lint:security
npm run build
```

## Non-Goals
- Does not represent a government authority, inspect sites, file complaints automatically, issue binding safety certifications, expose private records, or guarantee repair completion.
