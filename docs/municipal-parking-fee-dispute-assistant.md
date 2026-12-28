# Municipal Parking Fee Dispute and Digital Receipt Verification Assistant (#4298 / #4318 / #6107)

## 1. Repository Reconnaissance & Existing Overlap

Before extending `#4318` and `#6107` for `#4298`, the following existing routes, components, services, and utilities were inspected and intentionally reused rather than duplicated:

| Area | Existing Asset | Reuse / Boundary Decision |
|------|----------------|---------------------------|
| Fee transparency & receipt comparison | `src/pages/FeeEvidenceAssistant.jsx` (`/fee-evidence`), `src/pages/FeeReceiptDirectoryWorkspace.jsx` (`/fee-receipt-directory`), `src/services/feeTransparencyService.js` | Covers general government service-centre fees (e.g., passport, CSC) and static receipt guidance. Does **not** model municipal parking lots, GRAP air-quality surges, commercial complex free windows, receipt/board photo metadata stripping, or server-side Clerk RBAC review queues. Kept untouched to avoid regressions and merge conflicts. |
| Traffic e-Challan disputes | `src/pages/TrafficChallanWorkspace.jsx` (`/traffic-challan`), `src/services/trafficChallanService.js`, `src/services/trafficChallanStorage.js` | Handles traffic police e-Challan defects and Rule 167A / Section 208 Motor Vehicles Act compliance. Does **not** cover municipal surface/MLCP parking fee schedules, parking contractor receipts, or municipal/consumer parking escalation pathways. Kept untouched. |
| Prior parking baseline (#4318 & #6107) | `src/pages/ParkingFeeDisputePage.jsx` (`/parking-fee-dispute`), `src/features/parkingDispute/*`, `src/services/parkingDisputeEngine.js`, `api/_lib/handlers/parking-fee-dispute.js` | Provided the core catalog, discrepancy evaluator, reconciliation panel, and review queue, but lacked `Services.jsx` discovery, `RouteMetadata.jsx` / `diagnostics.js` registration, `sensitiveStorageGuardService.js` allowlist integration, binary JPEG/PNG fallback stripping (`imageMetadataStripper.js`), `bn`/`ta` UI translations, live edited-summary PII export guard, explicit 5-tier authority summary, deterministic ranking disclosure, classification appeals with maintainer resolution (`POST /correction-decision`), field-level audit `changes`, and interactive jsdom accessibility/E2E tests. Extended in-place rather than creating duplicate routes. |
| Image metadata stripping | `src/utils/imageMetadataStripper.js` (`stripJpegMetadataBytes`, `stripPngMetadataBytes`) | Reused directly as deterministic binary metadata-stripping fallback inside `src/services/parkingEvidenceService.js` whenever browser canvas re-encoding is unavailable. |
| Auth & role model | `src/context/AuthContext.jsx`, `src/services/roleService.js`, `api/_lib/handlers/agent-approval-inbox.js` (`defaultVerifyApprovalActor`) | Reused directly. Roles come strictly from Clerk `publicMetadata.role` (`admin` or `citizen`), never from email or display name. |
| Security & content safety | `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`), `api/_lib/abuseGuard.js` (`createRateLimiter`, `createSingleFlight`, `clientKey`), `eslint.security.config.js` | Reused directly. No `dangerouslySetInnerHTML`, `innerHTML`, or `document.write`. |
| Browser storage guard | `src/services/sensitiveStorageGuardService.js` (`STORAGE_INVENTORY_ALLOWLIST`, `inspectStorageWrite`) | Registered `civicbridge_parking_dispute_draft_v1` with `consentRequired: true` and enforced `inspectStorageWrite` before every local draft write. |
| Localization & plain language | `src/context/LanguageContext.jsx`, `src/utils/translationCoverage.js`, `src/components/common/UntranslatedBadge.jsx` | Genuine UI label translations across `src/locales/{en,hi,bn,ta}.json` (including `nav.parkingFeeDispute` and `parkingDispute.*`). Official source records stay English and display `UntranslatedBadge` in non-English locales; no machine translation of legal/procedural text. |
| Visual system & layout | `src/components/common/StandardPageHeader.jsx`, `src/index.css` CSS custom properties | Workspace uses existing dark/light theme tokens (`--bg-card`, `--bg-surface`, `--text-primary`, `--accent-main`, `--border-main`) with mobile-first responsive CSS grids and print styles. |
| Firestore rules | `firebase/firestore.rules` | Private citizen records already live under owner-only `users/{uid}/drafts` and `users/{uid}/checklists` (inaccessible even to admins). Uses server-only (`allow read, write: if false`) rules for `parkingTariffReviews`, `parkingCorrectionReports`, and `parkingReviewAudit`. |
| API dispatcher | `api/[...path].js` | Registered `"parking-fee-dispute"` in `baseHandlers` and `delegatedApiRoutes`; all relative imports carry explicit `.js` extensions for plain Node ESM runtime compatibility. |

## 2. End-to-End User Journey, Roles & Boundaries

- **Entry points:**
  - Navigation drawer link: `Parking Fee & Receipt Check` (`/parking-fee-dispute`)
  - Service directory link: `src/pages/Services.jsx` (`UTILITY_LINKS`)
  - Route aliases: `/parking-receipt-verification`, `/services/parking-fee-dispute`
  - Backend API base: `/api/parking-fee-dispute`
- **Roles:**
  1. **Guest / Anonymous Citizen:** Searches public tariffs & grievance authorities, runs fee discrepancy comparisons, validates/strips receipt image metadata locally, saves/loads/exports private drafts in browser storage (no account required), and submits zero-PII record correction requests.
  2. **Signed-in Citizen:** Same capabilities, with local draft storage strictly isolated by `user.id` scope key so separate accounts on a shared browser cannot read each other's drafts. (Optional future cloud sync maps cleanly onto existing owner-only `users/{uid}/drafts`.)
  3. **Maintainer (`admin` role in Clerk `publicMetadata`):** Accesses `/api/parking-fee-dispute/reviews`, `/audit`, and `POST /review` (enforced server-side with bearer JWT verification and optional `publicMetadata.jurisdiction` scoping) to approve, mark `needs_correction`, retire, or reopen source records with mandatory reasons and optimistic concurrency checks.
- **Outputs:**
  - Searchable catalog cards with separated **Official Requirement**, **Explanatory Tip**, and **Maintainer Note** blocks.
  - Neutral discrepancy observation summary (never asserting unlawful charging or filing confirmation).
  - Editable draft complaint/checklist summary exportable as TXT, JSON, clipboard copy, or print view — gated behind mandatory user review checkbox.
  - External portal links explicitly marked `(leaves Civic Help Setu)`.
- **Explicit Boundaries:**
  - Never initiates payments or requests passwords, OTPs, CVVs, UPI PINs, bank accounts, Aadhaar, PAN, phone numbers, or residential addresses.
  - Never claims a complaint, refund request, or RTI was submitted to any authority.

## 3. Authority Mapping

| Workflow Step | Level | Example Authoritative Destinations |
|---------------|-------|------------------------------------|
| Check lot authorization / posted municipal rates / local complaints | Municipal / Local Body | NDMC (`https://ndmc.gov.in`), MCD 311 / `155305` (`https://mcdonline.nic.in`), BMC (`https://portal.mcgm.gov.in`), PMC (`https://www.pmc.gov.in`), GHMC (`https://www.ghmc.gov.in`), BBMP Sahaaya / `1533` (`https://nammabengaluru.org.in` — transition notice flagged) |
| First written notice & receipt correction | Institutional / Operator | Site parking contractor, mall, hospital, or premises operator |
| Statutory parking rules & air-quality surge orders | State / Central | Transport Dept, GNCTD (`https://transport.delhi.gov.in`); CAQM GRAP directives (`https://caqm.nic.in`) |
| Commercial paid-service overcharge / deficiency (pre-litigation) | Central | National Consumer Helpline (`https://consumerhelpline.gov.in`, `1915` / `1800-11-4000`) |
| Formal paid-service deficiency complaint | District / Commission | e-Daakhil / e-Jagriti (`https://edakhil.nic.in` — portal transition flagged) |
| Certified parking tender / Area Parking Plan records | Central / State | RTI Online (`https://www.rtionline.gov.in` — central & listed bodies only) |
| Public authority grievance escalation | Central / Participating State | CPGRAMS (`https://pgportal.gov.in` — excludes RTI, court matters, purely private disputes) |

## 4. Provenance, Freshness Intervals & Moderation Policy

- **Versioned data model:** Every catalog record carries `id` (`PRK-<AREA>-<BODY>-<NNN>`), `schemaVersion` (`1.0.0`), `recordVersion`, `authorityLevel`, `jurisdiction` (`scope`, `state`, `district`, `municipality`), `source` (`title`, `issuingAuthority`, `jurisdiction`, `url`, `publicationDate`, `lastVerifiedDate`), `verificationStatus`, `tariffDataStatus`, and `freshnessTier`.
- **Freshness tiers (configurable in `src/constants/parkingDispute.js`):**
  - `dynamic_tariff`: **30 days** (NDMC base surface rates, CAQM GRAP orders)
  - `municipal_circular`: **90 days** (MCD, BMC, PMC, GHMC circulars)
  - `grievance_portal`: **90 days** (BBMP Sahaaya, NCH, e-Daakhil/e-Jagriti, CPGRAMS)
  - `statutory_rules`: **180 days** (Delhi Parking Places Rules 2019, RTI Online)
- **Stale gating:** Records exceeding their tier interval (or carrying missing/invalid/future verification dates) return `isStale: true` and `canPresentAsCurrentVerified: false`. Stale or conflicting records are blocked from automated fee comparisons and visually flagged in search results.
- **No-guess policy:** Publication dates not verified from an inspected gazette PDF are stored as `null` with an explicit note. Variable tender rates are marked `variable_by_lot` with `tariffs: []`.
- **Duplicate prevention:** `importTariffBatch()` rejects invalid records and duplicate stable IDs without overwriting existing records.
- **Moderation policy:** Public correction and classification appeal requests (`POST /api/parking-fee-dispute/corrections`) queue strictly as `pending_review` without altering live catalog data. Only verified `admin` reviewers within jurisdiction may transition record state (`approve`, `correct`, `retire`, `reopen`) or resolve/dismiss/escalate pending requests (`POST /api/parking-fee-dispute/correction-decision`) with a required 5–400 character non-PII reason, optimistic revision check (`409` on mismatch), and immutable `parkingReviewAudit` entries recording who (`actorId`), what changed (`changes` field diff + `previousState -> nextState`), when (`at`), and why (`reason`).
- **Update ownership:** Civic Help Setu municipal-services maintainers review `dynamic_tariff` records monthly (especially during Delhi-NCR GRAP season) and municipal/portal records quarterly.

## 5. Privacy, Evidence Handling & Known Limitations

- **Zero server upload for evidence:** Receipt and rate-board files remain strictly inside browser memory (and only non-binary metadata enters optional `localStorage` drafts).
- **Validation & metadata stripping:** Files are validated by allow-listed extensions (`.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`), MIME type, extension/MIME consistency, active SVG/XML/HTML payload rejection, size cap (`5 MB`), magic-byte signature, and image dimension cap (`4096×4096`). Raster images are redrawn onto a clean `<canvas>` (or stripped via deterministic binary JPEG/PNG segment removal from `imageMetadataStripper.js` when canvas is unavailable) to remove EXIF, GPS, XMP, text chunks, and camera tags.
- **Remaining exposure (explicitly disclosed in UI):**
  - Visible pixels in photos (vehicle plates, faces, printed phone numbers, UPI names, QR codes, text timestamps) remain visible after EXIF stripping.
  - PDF metadata (author, creator, timestamps) cannot be stripped safely purely inside the browser; PDFs are explicitly flagged `metadataStripped: false`.
  - Browser `localStorage` drafts are scoped per user ID / `guest`, but any user with OS/DevTools access to the same unlocked browser profile can inspect them; users on shared devices are advised to click **Clear saved draft**.
  - Serverless rate limiting (`api/_lib/abuseGuard.js`) is per warm function instance (in-memory), not globally distributed.
  - Non-English locales display translated interface labels where available; official records and rules stay in English.
  - `parkingTariffCatalog.js` currently covers Delhi (NDMC/MCD/Transport Dept/CAQM), Mumbai (BMC), Pune (PMC), Hyderabad (GHMC), Bengaluru (BBMP), and national channels (NCH, e-Daakhil, CPGRAMS, RTI Online); other Indian municipalities explicitly fall back to an unlisted-authority notice.

## 6. Schema Versioning, Migration & Rollback

This change is **purely additive** — no existing Firestore collections, `localStorage` keys, or service records were altered.

- **New Firestore collections (server-only via Admin SDK):**
  - `parkingTariffReviews/{recordId}`
  - `parkingCorrectionReports/{receiptCode}`
  - `parkingReviewAudit/{auditId}`
- **New `localStorage` key namespace:**
  - `civicbridge_parking_dispute_draft_v1:<userScope>` (`schemaVersion: 1`)
- **Future migration steps:** When incrementing `PARKING_SCHEMA_VERSION` or `PARKING_DRAFT_SCHEMA_VERSION`, add a pure reader-side migrator before overwriting stored drafts, run `importTariffBatch()` dry-run validation against all catalog records, and keep old record IDs immutable (retire instead of deleting/renaming).
- **Rollback steps:**
  1. Revert the merge commit (removes routes, nav link, handler registration, and new UI modules cleanly).
  2. Optionally remove the three new deny-by-default rules from `firebase/firestore.rules` (leaving them in place safely keeps those collections locked).
  3. Existing `users/{uid}/drafts`, `MOCK_SERVICES`, `/fee-evidence`, and `/water-tanker` remain unaffected.

## 7. Evaluation Metrics

| Dimension | Measure / Target |
|-----------|------------------|
| Correctness | 100% of catalog records pass `validateParkingRecord()`; 0 duplicate IDs; stale/conflicting/missing schedules never emit confident overcharge calculations |
| Privacy | Zero PII accepted on `/corrections` and `/review`; zero raw image bytes persisted to server or `localStorage`; cross-user draft reads refused |
| Accessibility | Single `<h1>`, labeled form controls, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), visible focus outlines, `aria-live="polite"` status updates, contrast via theme tokens |
| Performance & Resilience | Lazy-loaded route chunk; core catalog readable offline or during 5xx/network failure with no external fonts/assets required |
| Maintainability | Pure shared domain engine (`parkingDisputeEngine.js`) reused by UI and serverless API; minimal 5-file footprint in existing shared files |

## 8. Manual Verification Steps for Maintainers

1. **Navigation & Layout:** Open `/parking-fee-dispute` from the navigation drawer at `375px`, `768px`, and `1280px` widths in dark and light themes. Confirm zero horizontal overflow and visible focus rings when tabbing.
2. **Search, Filters & Match Explanations:** Search `NDMC`, `155305`, and `PRK-IN-NCH-001`. Combine filters (e.g., `municipal` + `Delhi`), verify predictable sorting, active-filter chips, match explanation text, and Reset button restoration.
3. **Degraded / Conflict States:** Filter to `conflicting` and confirm BBMP Sahaaya (`PRK-KA-BBMP-001`) and e-Daakhil (`PRK-IN-EDK-001`) show conflict/transition notices and block automatic tariff assertions.
4. **Receipt Check & Neutral Framing:** Select `PRK-DEL-NDMC-001`, four-wheeler, `2` hours, paid `₹80` → confirm reported observation says `₹40.00 above the comparison baseline (observation only)` with GRAP/MLCP check reminders. Toggle the GRAP checkbox → confirm base rate comparison pauses safely.
5. **Evidence Validation & Metadata Stripping:** Attempt uploading a `.txt` or renamed file → verify safe rejection. Upload a valid JPEG/PNG → confirm preview renders and status says `EXIF stripped locally` with visible-pixel warning. Upload a valid PDF → confirm `Metadata check required`.
6. **Review Gate & Export:** Open Draft Summary & Checklist. Confirm Copy/Download TXT/Download JSON/Print buttons stay **disabled** until the review checkbox is checked. Save draft, reload, verify persistence; delete draft and confirm removal.
7. **External Links:** Click any official portal link and confirm it opens in a new tab with `rel="noopener noreferrer"` and explicitly states `(leaves Civic Help Setu)`.
8. **Maintainer RBAC:** As a guest or citizen (even with an email containing `admin`), open Maintainer Review and confirm access is denied (UI gate + HTTP `401`/`403` when calling `/api/parking-fee-dispute/reviews` or `/review` directly). As a Clerk `admin`, verify approve/correct/retire/reopen require a reason, reject stale revisions with `409`, and append audit entries.

## 9. Schedule Reconciliation, Evidence Chronology & Provenance History (#6107)

Issue `#6107` extends the existing `/parking-fee-dispute` workspace in place (no duplicate route or navigation entry added, zero new runtime dependencies):

- **Rule-tier separation:** `resolveRuleTier()` and `groupRecordsByRuleTier()` separate `national`, `state`, `district`, `municipal`, and `agency`-specific rules (`PRK-NCR-CAQM-001` is mapped to `agency` to prevent blending dynamic air-quality directives with general helplines or municipal fee charts).
- **Source version & amendment history:** Every catalog record now includes `source.effectiveDate` (`null` with explicit note when unverified), `supersededBy`, `supersedes`, `sourceVersions[]`, and `amendmentHistory[]`. `classifyRecordHealth()` flags `superseded`, `conflicting`, `incomplete`, `unavailable`, `retired`, and `stale` records for review and pauses automated tariff comparisons whenever any flag blocks certainty.
- **Line-by-line receipt reconciliation:** `reconcileReceiptAgainstSchedule()` compares user-entered receipt details against the selected schedule across jurisdiction boundary, effective date/health, fee baseline, conditional rules (GRAP surge / commercial ≤30-min window / missing receipt), and 7 receipt completeness checks (4 required, 3 optional).
- **Guided citizen journey & evidence checklist:** A 4-step keyboard-accessible stepper (`Find Schedule` → `Check Receipt` → `Reconcile & Timeline` → `Review & Print`) pairs with `EVIDENCE_CHECKLIST_ITEMS` (required vs optional evidence with progressbar) and a plain-language `PARKING_TERMINOLOGY_GLOSSARY`.
- **Evidence chronology & redaction:** `createChronologyEntry()` and `detectDuplicateEvidenceEntry()` prevent duplicate receipts from being logged twice, stamp every entry `origin: 'user_entered'` / `verifiedByAuthority: false` (never presented as official case status), and pass text through `redactSensitiveText()` to mask phone numbers, emails, Aadhaar/PAN, card digits, credentials, door/flat numbers, and vehicle plates in drafts, summaries, and JSON exports.
- **Additional module & tests:** `src/features/parkingDispute/ParkingReconciliationPanel.jsx` and `src/features/parkingDispute/ParkingReconciliationPanel.test.jsx`.
- **Shared files untouched:** `src/App.jsx`, `src/components/Navbar.jsx`, `src/locales/en.json`, `firebase/firestore.rules`, and `api/[...path].js` remain unchanged to avoid unnecessary diffs and merge conflicts.

## 10. Issue #4298 Completion & Verification Additions

Issue `#4298` audits and closes all remaining repository integration, metadata-stripping, appeal, audit-diff, localization, and interactive testing gaps while preserving 100% compatibility with `#4318` and `#6107`:

- **Discovery, metadata, diagnostics & storage guard:** Wired `/parking-fee-dispute` into `src/pages/Services.jsx` (`UTILITY_LINKS`), `src/components/RouteMetadata.jsx`, `src/utils/diagnostics.js` (`ROUTE_PATTERNS`), `src/components/Navbar.jsx` (`ACTIVE_ROUTE_ALIASES`), `src/App.jsx` (`/services/parking-fee-dispute`), and `src/services/sensitiveStorageGuardService.js` (`civicbridge_parking_dispute_draft_v1`).
- **Deterministic ranking & 5-tier authority clarity:** `explainSearchRanking()` explicitly discloses weighted fields (`Record ID`, `Title`, `Issuing authority`, `Location`, `Keywords`, `Helpline`, `Source title`) and deterministic tie-breakers in the UI; `mapIssueToAuthorities()` includes `tierResponsibilities` separating `municipal`, `institutional`, `state`, `district`, and `central` roles for every jurisdiction.
- **Evidence security & edited-summary PII guard:** Reused `stripJpegMetadataBytes` / `stripPngMetadataBytes` (`src/utils/imageMetadataStripper.js`) as binary fallback, blocked SVG/XML/HTML payloads and extension/MIME mismatches, cleared in-memory form fields on account switch, and added live `validateExportableSummary()` blocking + one-click redaction in Tab 4.
- **Classification appeal & maintainer audit diffs:** Added `submissionKind` (`record_correction` | `classification_appeal`) and `appealTarget` on `POST /corrections`, `POST /correction-decision` (`resolve` / `dismiss` / `escalate`), and `computeParkingRecordDiff()` recording structured field `changes` in `parkingReviewAudit`.
- **Multilingual UI labels:** Added genuine Hindi (`hi`), Bengali (`bn`), and Tamil (`ta`) UI labels alongside English (`en`) while keeping official catalog records untranslated with `UntranslatedBadge`.
- **Interactive verification:** Expanded `ParkingDisputeWorkspace.test.jsx`, `parkingDisputeEngine.test.js`, `parkingEvidenceService.test.js`, `tests/parking-fee-dispute-api.test.js`, and `tests/parking-service-discovery-regression.test.js` with jsdom keyboard/ARIA, filter preservation, E2E citizen flow, RBAC review queue, and recovery-state tests.
