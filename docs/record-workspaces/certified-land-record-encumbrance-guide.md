# Certified Land-Record Copy, Encumbrance Search and Registration-Office Retrieval Guide (#3190)

Route: `/learn/workspaces/certified-land-record-encumbrance-guide`.
Definition: `src/data/recordWorkspaces/certified-land-record-encumbrance-guide.js`.
Tests: `src/data/recordWorkspaceTests/certified-land-record-encumbrance-guide.test.jsx`.

## Purpose and scope
Property buyers and owners often need to verify encumbrances, trace historical deeds, or retrieve certified copies before mutation or loan underwriting, yet do not know which office issues certified copies, registration index searches, encumbrance statements, or revenue Records of Rights (RoR), or what date windows and parcel identifiers are required for a reliable search.

This State registry-aware workspace:
1. Separates **Certified Deed Copies**, **Registration Index Searches (Index I / Index II)**, **Encumbrance Statements / Certificates (Form 15 & Form 16 Nil EC)**, and **Revenue Records of Rights (7/12, Khatauni, Patta/Chitta, RTC/Pahani, Jamabandi)** with their issuing offices and books.
2. Explains search-window norms (13–15 years for bank/HFC loans, 30–35 years or mother-deed tracing for purchases) and flags pre-digitization periods requiring physical SRO counter / Form 22 applications.
3. Explicitly warns that a Book 1 Encumbrance Search (including a Form 16 Nil EC) **does not establish title** and may not reveal unregistered equitable mortgages, Book 3 Wills, Book 4 POAs, unnotified civil suits (`lis pendens`), or statutory tax dues.
4. Provides interactive checklists and automated cross-checks for **party names**, **survey/parcel identifier variants**, **registration references**, and **OCR reading slips**.
5. Avoids storing full deed copies or personal identity numbers by default.

## Typed domain schema & status transitions
- **State registry & portal rule (`stateRegistryRule`)**: `stateKey`, `stateUt`, `sroOrDistrictOffice`, `officeKind`, `portalName`, `portalStatus` (`active`, `migrated`, `degraded_timeout`, `sro_split`, `unverified`), `digitizedFromDate`, `effectiveFrom`, `publishedOn`, `expiresOn`, `requiredIdentifiers`, `rorEquivalentName`, `manualFormRef`, `supersededByRef`, `sourceUrl` (validated `.gov.in` / `.nic.in`), and `checkedOn`.
- **Land or registry record extract (`registryDocument`)**: `recordGroupKey`, `stateKey`, `documentKind` (`certified_deed_copy`, `registration_search`, `encumbrance_statement`, `revenue_record`, `court_or_tax_notice`), `issuingOffice`, `bookNumber` (`book_1`, `book_3`, `book_4`, `revenue_ror`), `copyGrade` (`certified_signed`, `informational_web`, `manual_index_extract`, `private_summary`), masked `docNumberRef`, `sroOrOfficeName`, `villageOrWard`, `parcelIdentifier`, `previousParcelIdentifier`, `executantNameRef`, `claimantNameRef`, `registrationOrIssueDate`, `searchFromDate`, `searchToDate`, `registeredEntriesCount`, `extractionConfidence` (`exact`, `ocr`, `summary`), `ocrSecondReviewed`, `checkedOn`, and `privateNote` (`private: true`).
- **Copy or search retrieval request (`retrievalRequest`)**: tracks `requestedKind`, `submissionChannel`, `applicationRef`, `previousStatus` -> `currentStatus` validated against `ALLOWED_RETRIEVAL_TRANSITIONS` (`drafting`, `submitted`, `fee_paid`, `search_in_progress`, `manual_search_required`, `deficiency_raised`, `certified_issued`, `nil_ec_issued`, `record_not_found`, `rejected_closed`, `cancelled_withdrawn`, `superseded_by_newer`), `feeAmount` (paise), `appliedOn`, `expectedSlaDays`, `issuedOrClosedOn`, `portalChangedNote`, and `checkedOn`.
- **Deed, EC, or RoR review check (`ocrReviewNote`)**: line-by-line review notes across `reviewArea`, `deedValue`, `ecOrIndexValue`, `revenueValue`, `matchOutcome`, `ocrConfidence`, `reviewedBySecondPerson`, `actionNeeded`, and `privateNote`.

## Domain rules & architecture separation
- **Data access & state helpers**: Uses `recordWorkspaceService.js` opt-in `localStorage` persistence (`persistence: 'device'`, off by default) plus pure helpers `upsertRegistryRecordIdempotent` (idempotency-key and semantic-duplicate safe writes), `appendAuditEntry` (privacy-safe redacted audit log), and `queryRegistryRecords` (search, filtering, sorting, and bounded pagination).
- **Business rules (`analyseLandRegistryGuide`)**:
  - `checkSearchDateCoverage` & `mergeAndFindDateGaps`: detects inverted dates, multi-search date gaps, trailing gaps up to `today`, sub-13-year and sub-30-year search spans, and pre-digitization periods before `digitizedFromDate`.
  - `detectParcelVariantsAndMismatches`: normalizes parcel prefixes (`Survey No.`, `Sy. No.`, `Khasra`, `Gat`, `CTS`, `Plot`, `Flat`) and leading zeros while keeping sub-division separators (`142/1`, `142-A`), and flags parent-vs-subdivision ambiguity, resurvey shifts, and parcel mismatches.
  - `documentDistinctionAndReviewFindings`: separates RoR vs. Registry records, warns on Nil/standard ECs, checks village/SRO consistency, detects OCR homoglyph confusions (`0`/`O`, `1`/`I`/`l`, `5`/`S`, `8`/`B` via `areLikelyOcrConfused`), and compares party names (`normalizePersonName`).
  - `statePortalAndFreshnessFindings`: flags migrated, degraded/timeout, split, expired, conflicting, non-official URL, and stale (`> 180` days) portal rules.
- **Authorization & privacy boundaries**:
  - `canPerformRegistryAction` restricts `verify_source_rule`, `approve_ocr_review`, `moderate_discrepancy`, `publish_portal_change`, `archive_superseded_rule`, and `manage_registry_config` to authorized roles and blocks self-approval.
  - `sanitizeTextInput`, `detectSensitiveDeedOrIdentityExposure`, `redactPrivacySensitiveValues`, and `buildPrivacySafeExport` prevent HTML injection, block Aadhaar/PAN/phone/email/IFSC/Voter ID/Passport/full-deed boilerplate dumps, and keep `privateNote` out of exported packets.
  - `evaluateRetrievalUiState` surfaces accessible `loading`, `offline`, `timeout`, `recoverable_error`, `empty`, `partial`, and `ready` states with recovery actions.

## Configuration, fixtures, limitations & maintenance
- **Synthetic fixtures**: Every record in `ws.example` and tests uses explicit `FIXTURE` / `(Test Fixture)` markers (`FIXTURE-KA-SRO-EAST`, `FIXTURE-PARCEL-142`, `FIXTURE-DOC-2016-1085`) and must never be mistaken for verified public land records.
- **Limitations**: State IGR forms, computerized cut-off dates, SRO boundary reorganizations, and statutory fees vary by State/UT and SRO and are not fetched live. This guide is an educational preparation aid, not legal advice or a title opinion.
- **Maintenance steps**:
  1. Re-verify `sources` URLs and `CHECKED` dates every 180 days (`FRESH_DAYS`) against `indiacode.gov.in`, `dolr.gov.in`, `dilrmp.gov.in`, `services.india.gov.in`, `igod.gov.in`, `igrmaharashtra.gov.in`, `kaveri.karnataka.gov.in`, `tnreginet.gov.in`, `nalsa.gov.in`, and `pgportal.gov.in`.
  2. When a State portal migrates or changes identifier fields, update `STATE_AUTHORITY_PROFILES` and keep the previous rule's `expiresOn` / `supersededByRef` intact rather than overwriting history.
  3. Run the verification suite below after any edit.

## Official sources (checked 2026-12-28)
- [India Code](https://indiacode.gov.in/): Registration Act, 1908 (Sections 17, 49, 51 Books 1–4, Section 57), Transfer of Property Act, 1882, and Limitation Act, 1963.
- [Department of Land Resources (DoLR)](https://dolr.gov.in/) & [DILRMP Portal](https://dilrmp.gov.in/): DILRMP, NGDRS, and ULPIN integration frameworks.
- [National Government Services Portal](https://services.india.gov.in/) & [IGOD](https://igod.gov.in/districts): Official State IGR, SRO, and Revenue portals.
- [IGR Maharashtra](https://igrmaharashtra.gov.in/), [Kaveri 2.0 Karnataka](https://kaveri.karnataka.gov.in/), and [TNREGINET Tamil Nadu](https://tnreginet.gov.in/): Representative State IGR registration portals.
- [NALSA](https://nalsa.gov.in/) & [CPGRAMS](https://pgportal.gov.in/): Legal aid (helpline 15100) and public grievance escalation.

## Verification & manual QA
### Automated tests
```bash
npx vitest run \
  src/data/recordWorkspaceTests/allWorkspaces.test.js \
  src/data/recordWorkspaceTests/certified-land-record-encumbrance-guide.test.jsx \
  src/services/recordWorkspaceService.test.js \
  src/pages/RecordWorkspacePage.test.jsx
npm run lint
npm run lint:security
npm run build
```

### Manual QA (Desktop, Mobile & Assistive Technology)
1. **Desktop & Responsive Zoom (1280px & 200% zoom)**: Open `/learn/workspaces/certified-land-record-encumbrance-guide`; confirm the four-record explanation, EC title warning, routing questions, checklists, and comparison tables wrap cleanly without horizontal scroll.
2. **Mobile (375px width)**: Verify touch targets, form select states (`Entered`, `Not known`, `Left blank`, `Not applicable`, `Unreadable`), and printable packet wrapping fit cleanly inside `375px`.
3. **Keyboard & Screen Reader**: Navigate sequentially with `Tab` / `Shift+Tab` / `Space` / `Enter`; verify `<main>` / `<h1>` structure, `<label for>` bindings, `role="alert"` focus movement on invalid submit, and `aria-live="polite"` announcements on routing and record additions.
4. **Privacy & Export Check**: Load the invented example, verify `privateNote` appears only on-screen and is omitted from `Show printable packet` / `Download packet (.txt)`, verify typing a PAN or phone number is blocked with an inline error, and verify `Erase everything on this page` clears local state.
