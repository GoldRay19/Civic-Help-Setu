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

## #3801 workflow additions

This issue extends the existing BOCW reconciliation route; it does not add a parallel page.

- The jurisdiction model separates the central BOCW framework reference, a state-board profile, and the worker's optional district context. District office routing is explicitly marked for official confirmation because the current fixture set does not verify district-specific office mappings.
- The evidence chronology accepts application-reference, board-notice, response, and appeal-milestone events. These are user-entered records and are not treated as proof of submission or an authority decision.
- Benefit records show the issuing board, state scope, effective date, last verification date, and a computed freshness state. Missing, invalid, future-dated, and stale verification dates require human confirmation.
- Source correction notes are private, consent-gated local drafts. They can be removed or exported as JSON. They are not sent to Civic Help Setu, the board, or a reviewer automatically, and their status remains `LOCAL_DRAFT_NOT_SUBMITTED` until a user shares them outside the app.
- The local storage schema is versioned as `1.1.0`; older saved workspaces load with an empty source-review list.
- English, Hindi, Bengali, and Tamil labels are provided for the new jurisdiction and source-review controls. Existing page labels keep their current fallback behavior.

## Source and authority boundaries

- The central framework link points to the Ministry of Labour & Employment's BOCW information portal: <https://apps.labour.gov.in/bocw/>. It describes the central framework and state-board role; it is not used to infer a state benefit amount or district office.
- State benefit, fee, renewal, and appeal details remain tied to each record's state-board source and dated metadata. Confirm the current rule with the issuing board before acting.
- The Maharashtra board's official page identifies education, accident, housing, pension, and maternity among board functions: <https://mahabocw.in/en/functions-of-department/>. This page supports the category taxonomy only; it does not validate every amount or eligibility condition in other records.

## Manual QA additions

1. Select a mapped state and enter a district. Confirm the page preserves the district as context and explicitly says the district route is not mapped.
2. Select an unmapped state and confirm state-specific renewal and benefit values remain unavailable rather than being copied from another state.
3. Add application, notice, response, and appeal milestones; verify they remain user-entered chronology items.
4. Add a source-review note, export it, and confirm the JSON says `NOT_SUBMITTED`. Confirm it contains no identity-document fields.
5. Enter a sensitive identifier in a source-review note and confirm local validation rejects it.
6. Withdraw local-storage consent and confirm saved checklist, evidence, and source-review drafts are cleared.
7. Use the interface with keyboard-only navigation and a screen reader; verify the fifth tab and its form labels/alerts are announced.
