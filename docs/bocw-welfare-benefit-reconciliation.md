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

## #6102 Renewal, Cess Benefit & Grievance Navigator additions

Extends the existing `/bocw-benefit-reconciliation` workspace (no duplicate page added) and adds a discoverable entry in `src/components/Navbar.jsx`.

- **Discoverability & cross-links**: Added `Construction Worker Renewal & Cess Benefit Navigator` (`/bocw-benefit-reconciliation`) to the Navbar quick-search and drawer workspace menu without duplicating `/construction-worker-welfare` or `/construction-worker-benefit-tracker`. Cross-links to `/learn/construction-worker-claims` (document-vs-response comparison) and `/learn/workspaces/construction-worker-welfare-board` (work certificates & cess query records).
- **5-layer jurisdiction separation**: `getBocwJurisdictionScope()` and the new `Cess & Grievance Routes` tab keep **national**, **state**, **district**, **municipal**, and **agency** rules separate and clearly labelled (retaining backwards-compatible keys `centralFramework`, `stateBoard`, and `districtOffice`).
- **Guided citizen journey & progress**: Plain-language numbered steps (`GUIDED_JOURNEY_STEPS`), official next steps, required-vs-optional evidence badges on checklist items, and accessible `role="progressbar"` indicators on both the journey overview and each of the 4 checklists.
- **Welfare cess & official grievance routes**: `CESS_NAVIGATION_GUIDE` explains the employer-paid 1%–2% welfare cess under the Code on Social Security, 2020 (sections 100, 106, 107 & 164; source: `https://indiacode.gov.in/`, verified 2026-12-11). `OFFICIAL_GRIEVANCE_ROUTES` covers CPGRAMS (`https://pgportal.gov.in/`), NALSA (`https://nalsa.gov.in/`, helpline `15100`), CLC state labour departments (`https://clc.gov.in/state-labour-departments/`), and explicit unavailable/confirmation-needed entries for district, municipal, and portal channels. No contacts, fees, or deadlines are fabricated.
- **Plain-language glossary & content-kind badges**: `BOCW_GLOSSARY` explains key official terms; UI distinguishes `Verified source`, `General guidance`, and `User-entered · not officially confirmed`.
- **Source versions, validation, duplicate detection & redaction**: Added `RULE_AMENDMENT_HISTORY`, `INCOMPLETE` and `UNAVAILABLE` verification statuses, `recordReviewFlags`, `validateBocwPublicRecord()`, `detectDuplicateBocwRecords()`, `redactSensitiveValues()`, and duplicate blocking in `BocwEvidenceLogStore`.
- **Local reviewer notes & auditable change history**: `BocwSourceCorrectionQueue.addReviewerNote()` appends non-PII local reviewer notes and an append-only `changeHistory` trail while strictly preserving `LOCAL_DRAFT_NOT_SUBMITTED` and `officialDecision: false`.
- **Offline, draft-recovery, empty & retry states**: Live `online`/`offline` banner, `loadBocwWorkspaceStateWithStatus()` recovery and corrupted-JSON retry/clear controls, and Benefits review-status filter with empty state and reset button.
- **Storage schema**: Bumped to `1.2.0`; pre-`1.2` saved drafts migrate cleanly with empty `reviewerNotes` and `changeHistory` arrays.

## Maintenance & verification

- Re-verify cess, statutory, and grievance sources every 180 days (or sooner when state boards publish new circulars). Never update `lastVerifiedAt` on a failed check.
- Automated checks cover validation, duplicates, redaction, amendment history, 5-level jurisdiction boundaries, permissions/consent, storage migration/corruption recovery, and UI accessibility controls (note: running `.test.jsx` jsdom suites requires `jsdom` installed in `node_modules`).
- No new npm dependencies were added.
