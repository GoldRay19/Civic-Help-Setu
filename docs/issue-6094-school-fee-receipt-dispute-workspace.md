# School Fee Receipt Dispute & Published Fee Order Comparison Workspace (`#6094`)

## Overview
- **Issue**: `#6094` — `[NSOC26][level3][feature] School Fee Receipt Dispute and Published Fee Order Comparison Workspace`
- **Route**: `/learn/school-fee-receipt-dispute-workspace` (auto-discovered via [`src/learn/routes/school-fee-receipt-dispute-workspace.js`](../src/learn/routes/school-fee-receipt-dispute-workspace.js); zero edits to `src/App.jsx`, navigation bars, or shared registries)
- **Feature Module**: [`src/features/schoolFeeReceiptDisputeWorkspace/`](../src/features/schoolFeeReceiptDisputeWorkspace/)

## Reuse of Existing Repository Assets
- Reuses `STATE_SCHOOL_FEE_REGULATORS` and `STANDARD_FEE_HEADS` from `src/data/schoolFeeRegulatoryData.js`.
- Reuses `SchoolFeeComplaintOrganizerService.reconcileFeeReceipts` from `src/services/schoolFeeComplaintOrganizerService.js` for baseline line-by-line arithmetic reconciliation.
- Distinct from and cross-links to:
  - `/learn/public-school-scholarship-fee-waiver-comparison` (Scholarship & RTE fee waiver comparison, `#5456`)
  - `/fee-receipt-directory` (General government service fee & receipt verification directory, `#1416`)

## Key Capabilities
1. **Jurisdiction Isolation**: Strictly separates rules, published fee orders, and required-versus-optional checklists for `IN-UP`, `IN-MH`, `IN-DL`, and `IN-TN`. Cross-jurisdiction comparisons trigger explicit mismatch warnings.
2. **Version & Freshness Management**: Tracks `version`, `supersedesId`, `conflictingWithId`, `missingPages`, `lastVerified`, `effectiveFrom`/`effectiveTo`, and `verificationStatus`. Records older than `180` days are flagged `stale` without overwriting older versions.
3. **Status Integrity**: Every user-entered receipt comparison, chronology note, clarification memo, and export carries `isOfficialStatus: false` and `isOfficialDetermination: false`.
4. **Validation, Duplicate Detection & Review Controls**: Validates public order submissions (HTTPS source URL, valid date ordering, non-negative amounts, no PII), detects duplicate orders and receipts, enforces role + jurisdiction permission checks for review updates, and logs redacted audit entries.
5. **Privacy & Redaction**: Automatically redacts Aadhaar, PAN, GSTIN, OTP/password/secrets, phone numbers, emails, UPI/IFSC/bank account references, and labeled personal names from exports and audit logs. Uses formula-safe CSV escaping.
6. **Accessibility & Resilience**: Skip link, roving keyboard tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), ARIA live regions, English/Hindi UI strings (`locales.js`), dark/light theme support, print stylesheet, offline banner with retry, and SSR-safe local draft recovery.

## Data Provenance & Maintenance
- All fee order records and demo scenarios in `catalog.js` are clearly marked `isSyntheticExample: true` with zero real personal data or credentials.
- Official portal URLs link only to HTTPS `.gov.in` / `.nic.in` domains (`madhyamikshiksha.upsdc.gov.in`, `education.maharashtra.gov.in`, `edudel.nic.in`, `tnschools.gov.in`).
- To update a published fee order, append a new version referencing `supersedesId` and record an amendment history entry rather than deleting the prior version.

## Verification
```bash
npx vitest run src/features/schoolFeeReceiptDisputeWorkspace src/services/schoolFeeComplaintOrganizerService.test.js src/learn/LearnRoutes.test.jsx
npx eslint src/features/schoolFeeReceiptDisputeWorkspace src/learn/routes/school-fee-receipt-dispute-workspace.js
npm run lint:security
npm run contracts:check
npm run build
```
