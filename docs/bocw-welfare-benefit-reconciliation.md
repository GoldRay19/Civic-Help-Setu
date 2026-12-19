# Building and Other Construction Worker Welfare Board Benefit Reconciliation (#3781)

A state-aware assistant to reconcile Building and Other Construction Workers (BOCW) Welfare Board registration and renewal dates with officially documented welfare benefits, surface overlapping or superseded circulars, guide 4-stage checklists, and build a privacy-safe grievance evidence log and printable chronology.

## Routes & Key Files

- **Routes**: `/bocw-benefit-reconciliation`, `/bocw-reconciliation`, `/construction-worker-benefits` (registered in `src/App.jsx` and `src/utils/diagnostics.js`)
- **Data, State Profiles, Benefit Rules, Circulars & Multilingual Strings**: `src/data/bocwBenefitReconciliationData.js`
- **Reconciliation Engine, Circular Detection & Chronology Service**: `src/services/bocwBenefitReconciliationService.js`
- **Consent-Gated Local Storage**: `src/services/bocwBenefitReconciliationStorage.js` (allowlisted as `chs_bocw_benefit_reconciliation_v1` in `src/services/sensitiveStorageGuardService.js`)
- **Workspace UI & Print Styles**: `src/pages/BocwBenefitReconciliationPage.jsx`, `src/pages/BocwBenefitReconciliationPage.css`
- **Tests**:
  - `src/services/bocwBenefitReconciliationService.test.js`
  - `src/services/bocwBenefitReconciliationStorage.test.js`
  - `src/pages/BocwBenefitReconciliationPage.test.jsx`

## Scope & Acceptance Criteria Coverage

1. **State-Mapped Registration, Renewal & Contribution Requirements**
   - Maps `STATE_BOARD_PROFILES` across Uttar Pradesh (`UPBOCW`), Delhi (`DBOCWWB`), Maharashtra (`MBOCWWB`), Karnataka (`KBOCWWB`), Gujarat (`GBOCWWB`), Tamil Nadu (`TNCWWB`), Punjab (`PBOCWWB`), and Assam (`ABOCWWB`), while flagging unmapped states/UTs explicitly without fabricating fees or renewal cycles.
2. **Documented Benefit Catalogue (`education`, `maternity`, `accident`, `housing`, `pension`)**
   - Every benefit rule in `BOCW_BENEFIT_RULES` carries `state`, validated `sourceUrl`, `effectiveDate`, `lastVerifiedAt`, and `verificationStatus`.
3. **Date & 90-Day Work-History Reconciliation (No Approval Predictions or Legal Guarantees)**
   - Compares manually entered registration date, last renewal date, contribution paid-through date, worker age, and 90-day work-history certificate availability against published board conditions.
   - Explicitly flags `EXPIRED_REGISTRATION`, `IN_GRACE_PERIOD`, `WAITING_PERIOD_NOT_MET`, and `INCOMPLETE_WORK_HISTORY_EVIDENCE`.
   - Enforces `approvalPrediction: 'NOT_PERMITTED'` and `legalGuarantee: false` across all reconciliation outputs and UI banners.
4. **Separate 4-Stage Checklists**
   - Distinct checklists for `application`, `renewal`, `rejection`, and `appeal`.
5. **Grievance Evidence Log & Printable Chronology**
   - Logs masked references and dated events with chronological sorting, `@media print` support, and Markdown/JSON download.
6. **Overlapping & Superseded Circular Flags**
   - Surfaces `SUPERSEDED`, `OVERLAPPING`, and `CONFLICTING` circular warnings (including e-Shram vs. State BOCW distinction, consolidated state circulars, and conflicting undated PDFs).
7. **Multilingual, Accessible, Zero-Sensitive-Upload Forms**
   - Supports `en`, `hi`, `bn`, and `ta`, plain-language and low-bandwidth modes, keyboard-accessible tabs, zero `<input type="file">`, and `validateNoCredentialsOrSensitivePII()` rejecting Aadhaar, PAN, Voter ID, Passport, phone, email, IFSC, OTP, password, and JWT tokens.

## Verification

```bash
npx vitest run src/services/bocwBenefitReconciliationService.test.js src/services/bocwBenefitReconciliationStorage.test.js src/pages/BocwBenefitReconciliationPage.test.jsx
npm run lint
npm run lint:security
npm run contracts:check
npm run build
```
