# Traffic E-Challan Evidence Review and Grievance Preparation Workspace (#4299)

## 1. Repository Inspection & Existing Overlap Analysis

Before expanding `#4299` on top of the `#4319` baseline, existing traffic e-challan modules and shared Civic Help Setu services were inspected and intentionally preserved or reused:

| Existing Module / Route | Current Behaviour | Why It Does Not Already Cover #4299 |
|---|---|---|
| `/traffic-echallan-workspace`, `/echallan-dispute`, `/traffic-fine-contest` (`src/pages/TrafficChallanWorkspace.jsx`, `src/services/trafficChallanService.js`, `src/services/trafficChallanStorage.js`, `#1340`) | Scores CMVR Rule 167A camera defects and Section 208 contest strength, renders petition drafts, and saves local dispute records (with an initial sample record containing `ownerName`, `ownerContact`, `ownerAddress`, `vehicleNumber`) in `civicbridge_echallan_dispute_vault`. | Does not provide a curated multi-state authoritative catalog, versioned ingestion validation, volatility-based freshness gating, separated 5-tier jurisdiction mapping (`central`, `state`, `district`, `municipal`, `institutional`), local image validation and EXIF stripping, plain-language multi-filter deterministic search, zero-PII correction/appeal receipts, or server-side Clerk RBAC source moderation. |
| `/learn/traffic-echallan-review` (`src/features/challanReview/*`, `api/_lib/handlers/traffic-echallan-review.js`, `#4319` baseline) | Compact 3-jurisdiction (`DL`, `TN`, `MH`) learning module with 9 records (`version: 1`), PNG-only preview (`files.js`), ephemeral component state lost on refresh, non-editable generated `<pre>` summary, and root-only `GET`/`POST /api/traffic-echallan-review`. | Lacked multi-state coverage across all 5 authority tiers, configurable freshness thresholds, multi-format (`JPG`/`PNG`/`WEBP`/`PDF`) validation with binary + canvas EXIF stripping, per-user isolated `localStorage` persistence under `sensitiveStorageGuardService`, editable review-gated summaries, appeal resolution receipts, field-diff audit trails, `en`/`hi`/`bn`/`ta` locale bundles, and top-level `App.jsx`/`Navbar.jsx`/`Services.jsx`/`RouteMetadata.jsx` integration. |
| `/learn/traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide` (`src/features/traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide/*`) | Generic 20-task manual study checklist where citizens supply and verify their own URLs. | Lacks curated `.gov.in`/`.nic.in` source provenance, automated freshness gating, local photo EXIF stripping, timeline/payment conflict checks, or maintainer review queues. |
| Shared Civic Help Setu utilities (`imageMetadataStripper.js`, `piiLeakageGuardService.js`, `sensitiveStorageGuardService.js`, `safeContent.js`, `challanReview/files.js`, `agent-approval-inbox.js`, `abuseGuard.js`) | Existing binary JPEG/PNG metadata strippers, PII regex guard, localStorage allowlist guard, HTTPS URL sanitizer, shared file download/PNG preview helpers (`save`, `privateImage`), Clerk JWT verifier, and rate limiter/single-flight utilities. | Reused directly to avoid duplicating security logic and to preserve `anganwadiSupply`, `waterQualityNavigator`, and `telecomOutage`, which import `{ save, privateImage } from '../challanReview/files'`. |

## 2. User Journey & 5-Tier Jurisdiction Responsibility Map

Users enter via `/traffic-echallan-review` (aliases `/echallan-evidence-review`, `/services/traffic-echallan-review`, `/learn/traffic-echallan-review`, or the link from `/traffic-echallan-workspace`) with no account required:

1. **Tab 1 — Notice & 5-Tier Authority Map:**
   - Select State/UT (`All-India / Central`, `Delhi`, `Maharashtra`, `Tamil Nadu`, `Karnataka`, `Uttar Pradesh`, or `Other / Unlisted State or UT`), issuing authority context, primary issue category, alleged offence, vehicle/ownership comparison, location/direction comparison, signage visibility, payment status, court referral status, and dated timeline (`incidentDate`, `noticeDate`, `paymentDate`, `followupDate`).
   - Evaluates timeline conflicts (`noticeDate < incidentDate`, `paymentDate < incidentDate`), payment/receipt conflicts (`Unpaid` with payment date/receipt), Virtual Court vs Traffic Police portal boundaries, and signage/ownership cues using strictly neutral, non-evasion wording.
   - Displays separated 5-tier authority cards:
     - **Central (`central`):** MoRTH NextGen e-Challan Grievance Directory (`echallan.parivahan.gov.in/gsticket/`), Parivahan Payment Verification (`echallan.parivahan.gov.in/payment-verification`), eCommittee Virtual Courts (`vcourts.gov.in/virtualcourt/`), Vahan (`vahan.parivahan.gov.in/`), MoRTH CMVR framework (`morth.nic.in/`), CPGRAMS scope boundary (`pgportal.gov.in/`, `partial`), and Central RTI Online (`rtionline.gov.in/`, explicitly `unsupported` for state traffic police challans).
     - **State (`state`):** Delhi Traffic Police (`traffic.delhipolice.gov.in/`), Delhi Transport (`transport.delhi.gov.in/`), Maharashtra NextGen (`echallan.parivahan.nic.in/grievance`) & MVD (`transport.maharashtra.gov.in/`), Tamil Nadu NextGen & CM Cell (`cmcell.tn.gov.in/`), Karnataka iPGRS (`ipgrs.karnataka.gov.in/`), and UP Jansunwai (`jansunwai.up.nic.in/`). Unlisted States/UTs trigger an explicit warning instead of substituting another state.
     - **District (`district`):** District Traffic Magistrate / Lok Adalat Registry (`url: null`, `verificationStatus: 'missing'` — never fabricates unverified court schedules or phonebooks) and District Registering Authority (RTO) transfer verification via `parivahan.gov.in/`.
     - **Municipal (`municipal`):** BMC (`portal.mcgm.gov.in`), GCC (`erp.chennaicorporation.gov.in/pgr/`), BBMP (`bbmp.gov.in/`), and MCD (`mcdonline.nic.in/`) strictly scoped to local street signage, lane markings, and civic parking zones — never claiming municipal power to cancel police e-challans.
     - **Institutional (`institutional`):** Campus, cantonment, port, airport, and private-premise boundary (`url: null`, `verificationStatus: 'conflicting'`) distinguishing internal security/parking slips from statutory MV Act e-challans.

2. **Tab 2 — Authoritative Sources, Freshness Policy & Appeals:**
   - Search by plain-language phrase/synonyms (`wrong vehicle`, `cloned plate`, `signage`, `payment`, `duplicate`, `virtual court`, `rto`), State/UT, authority tier, category, record ID, verification status, and freshness window, with combined filters and draft-preserving `Reset filters`.
   - Deterministic ordering (`relevance`, `authority_tier`, `last_verified_desc`, `id_asc`) with explicit ranking explanation text.
   - Displays `Official procedure / scope`, `Explanatory planning tip (non-statutory)`, `Maintainer note`, and `Scope limitation` separately, plus explicit `loading`, `empty`, `partial_offline`, `network_error`, and `server_error` (`5xx`) recovery banners with `Retry live sync`.
   - Zero-PII public Source Correction & Classification Appeal form (`POST /api/traffic-echallan-review/corrections`) returning receipt `ECR-COR-XXXX-XXXX`, plus the Maintainer Source Review & Audit Queue (`ChallanSourceReviewQueue.jsx`).

3. **Tab 3 — Private Checklist & Evidence Preparation:**
   - 6-item interactive preparation checklist and browser-local file check supporting `JPG`, `PNG`, `WEBP`, and `PDF` up to 5 MB (4096×4096 px); rejects executables, HTML, SVG, scripts, and spoofed headers.
   - Strips raster EXIF/GPS/comment metadata via canvas redraw and `stripJpegMetadataBytes` / `stripPngMetadataBytes` fallback while explicitly disclosing visible pixel exposure (plates, faces, QR codes, bank digits) and unstripped PDF properties.
   - Saves sanitized metadata-only drafts per user/guest scope under `chs_traffic_challan_review_v1` (guarded by `inspectStorageWrite`) and supports JSON checklist export and sanitized JSON restore (stripping untrusted references and approvals).

4. **Tab 4 — Editable Summary & Export:**
   - Generates a structured summary containing issue category, offence, dates, ownership/signage/payment/court observations, private evidence inventory, 5-tier guidance, current verified official references (excluding stale/unverified/unavailable records), and non-evasion / non-submission disclaimers.
   - Fully editable `<textarea>` with live PII/credential check and a mandatory user review checkbox that gates Copy, Download `.txt`, and Print. External portal links explicitly state `(leaves Civic Help Setu)`.

## 3. Data Provenance, Freshness Policy & Moderation Governance

- **Catalog Owner:** Civic Help Setu Transport & Legal Access Maintainers (`src/data/trafficChallanReviewCatalog.js`, catalog version `2026.12.1`, schema `1.0.0`).
- **Source Provenance:** Every non-null URL uses `https://` on verified `.gov.in` or `.nic.in` domains already attested in the repository. Unconfirmed `publicationDate` / `effectiveDate` fields remain `null`. No statutory fines, contest deadlines, or district court schedules are fabricated.
- **Configurable Freshness Policy (`FRESHNESS_MAX_AGE_DAYS`):**
  - `payment_portal`: `30` days
  - `grievance_channel`: `30` days
  - `court_guidance`: `60` days
  - `signage_road_authority`: `90` days
  - `statutory_framework`: `180` days
  - Any record exceeding its review interval, carrying a future/invalid verification date, or holding a non-`verified` status has `canPresentAsCurrentVerified: false`, displays a danger banner, and is omitted from verified summary citations.
- **Moderation & Audit Governance:**
  - Server-side Clerk JWT + `publicMetadata.role === 'admin'` + `publicMetadata.jurisdiction` checks (`authorizeMaintainer` + `isJurisdictionPermitted`) protect `/reviews`, `/audit`, `/review`, and `/correction-decision`. Email and display name are never used for privilege checks.
  - Review transitions (`approve`, `correct`, `needs_correction`, `retire`, `reopen`) enforce optimistic `expectedRevision` matching (`409` on conflict) and write field-level diffs (`computeRecordDiff`), `reviewer`, `reason`, and UTC ISO timestamp to append-only `challanReviewAudit`.
  - Public write endpoint `POST /api/traffic-echallan-review/corrections` enforces IP-keyed rate limiting (`12 req / 60s`), `16 KB` payload cap, PII screening, and single-flight deduplication.
  - Legacy root `GET`/`POST /api/traffic-echallan-review` remains backward-compatible with `#4319` contracts (`src/features/challanReview/reviews.test.js`).

## 4. Non-Evasion, Privacy Boundaries & Known Limitations

- **No evasion advice & no automatic filing:** Civic Help Setu strictly organizes factual evidence and official destinations. It never advises evading lawful traffic penalties and never submits complaints or court filings.
- **Language boundary:** Genuine UI label translations live in `src/locales/{en,hi,bn,ta}.json` (`nav.trafficChallanReview`, `challanReview.*`). Official source requirements stay in authoritative English with `UntranslatedBadge` disclosure.
- **Known limitations:**
  - District traffic magistrate court registries, district Lok Adalat dates, and institutional campus rules are unavailable locally and marked `missing` or `conflicting` (`url: null`).
  - Visual content inside images (plates, faces, payment QR/receipts) and PDF document properties cannot be automatically redacted in-browser and require manual masking before uploading to an official portal.
  - Serverless in-memory rate limiting applies per warm instance; edge/WAF rate limiting is recommended in production deployments.

## 5. Migration & Rollback Strategy

- **Additive Schema & Isolation:**
  - Browser drafts use `localStorage` key `chs_traffic_challan_review_v1` (`schemaVersion: 1`) scoped per `user:<id>` or `guest`, leaving `#1340` (`civicbridge_echallan_dispute_vault`) and other routes untouched.
  - Server collections `challanSourceReviews`, `challanCorrectionReports`, and `challanReviewAudit` are locked against direct client read/write in `firebase/firestore.rules`. Legacy `#4319` docs lacking `statusOverride` are safely ignored by `extractReviewOverlays` unless retired.
- **Zero-Risk Rollback:**
  1. Revert the feature branch commit(s) to restore the `#4319` `/learn/traffic-echallan-review` baseline without affecting `/traffic-echallan-workspace` or unrelated modules (`anganwadiSupply`, `waterQualityNavigator`, `telecomOutage`).
  2. Retain `challanReviewAudit` and `challanCorrectionReports` in Firestore as server-only audit history; no destructive wipe is required.
  3. Users' exported `.txt` summaries and `.json` checklists remain self-contained offline.

## 6. Measurable Acceptance Checks

| Dimension | Measurable Criterion | Verification Method |
|---|---|---|
| Correctness | Strict schema/URL/ISO-date validation rejects invalid records and conflicting duplicate IDs; stale/non-verified sources blocked from verified presentation; all 5 authority tiers separated | `src/services/trafficChallanReviewEngine.test.js` & `src/data/trafficChallanReviewFixtures.js` |
| Privacy & Security | Zero PII/credentials accepted in notes, storage, corrections, or exports; raster EXIF stripped; executables/HTML/SVG rejected; per-user isolated drafts; server-side Clerk RBAC + jurisdiction scoping + rate limits + `409` concurrency check | `src/services/trafficChallanReviewEvidenceService.test.js`, `tests/traffic-echallan-review-api.test.js`, `npm run lint:security` |
| Accessibility | Single `<h1>`, paired `<label htmlFor>`, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"`, `role="alert"`, responsive grids (`360px`/`768px`/`1280px`) with zero horizontal overflow | `src/features/challanReview/Navigator.test.jsx`, `src/pages/TrafficChallanReviewPage.test.jsx` |
| Performance & Resilience | Lazy-loaded route chunk; low-bandwidth mode toggle; graceful handling of `loading`, `empty`, `partial_offline`, `network_error`, and `server_error` (`503`) with zero external asset dependencies | `src/features/challanReview/Navigator.test.jsx`, `npm run build` |
| Regression & Maintainability | Existing `/traffic-echallan-workspace`, `/learn/traffic-echallan-review`, wrong-vehicle guide, `files.js` (`save`, `privateImage`), `MOCK_SERVICES`, `Navbar`, `Services`, `RouteMetadata`, `locales`, and `api/[...path].js` remain green | `tests/traffic-echallan-review-regression.test.jsx`, `src/features/challanReview/reviews.test.js`, `plan.test.js`, `npm test` |
