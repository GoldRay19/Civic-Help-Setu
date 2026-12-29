# Traffic Signal Failure and Junction Safety Incident Coordination System (#4300)

## 1. Repository Inspection & Overlap Analysis

Before designing `#4300`, all existing traffic-signal, crossing, road-safety, sign-inspection, and municipal infrastructure modules in Civic Help Setu were inspected and preserved intact:

| Existing Module / Route | Current Behaviour | Why It Does Not Already Cover #4300 |
|-------------------------|-------------------|---------------------------------------|
| `/signal-outage-reports`, `/traffic-signal-outages` (`src/pages/SignalOutageReportWorkspace.jsx`, `src/services/signalCrossingMonitorService.js`, `src/services/signalOutageWorkflowService.js`, `api/_lib/handlers/signal-outage-reports.js`, `#2723` / `#2743`) | Authenticated Clerk sign-in workflow submitting coordinate/asset outages against synthetic demo junctions (`IN-DL`, `IN-KA`) with zero attachments ("No photos are collected"). | Requires login before reporting; has no multi-state authoritative public source catalog (`source.title`, `publicationDate`, `lastVerifiedDate`), no configurable volatility-based freshness blocking, no separated 5-tier authority mapping (`central`, `state`, `district`, `municipal`, `institutional`), no local EXIF-stripped evidence preparation, no editable review-gated complaint summary export without an account, and no maintainer source diff audit queue. |
| `/learn/pedestrian-crossing-signal-fault-hub` (`src/features/pedestrianCrossingSignalFaultHub/*`, `#6110`) | Learn-only browser module focused on pedestrian crossing faults and accessible detours using illustrative sample notices (`isIllustrativeSample: true`) and local demo roles. | Lacks top-level `App.jsx` / `Navbar.jsx` / `Services.jsx` / `RouteMetadata.jsx` / `diagnostics.js` discovery, lacks a server API with Clerk JWT RBAC + Firestore audit trail + rate-limited correction/appeal receipts, lacks magic-byte file upload validation & raster EXIF stripping, lacks 4-arm conflicting traffic direction coordination, and lacks configurable per-volatility freshness intervals. |
| `/road-safety` (`src/pages/RoadSafetyDashboard.jsx`, `src/services/roadSafetyBlackspotService.js`, `api/_lib/handlers/road-safety-audit-review.js`) | Highway/corridor blackspot detection and crash-aggregate review under MoRTH IRC SP:88 guidelines. | Built for corridor crash-history risk scoring rather than time-bounded traffic signal failures, conflicting signal phases, pedestrian crossing safety, or resident incident coordination. |
| `/road-sign-inspections` (`src/pages/RoadSignInspectionWorkspace.jsx`, `src/services/roadSignInventoryService.js`, `#2750`) | Staff-only inspection workflow for static road signs. | Intended for internal staff sign inventory checks rather than public multi-state traffic signal failure coordination. |
| `/streetlight-repair-monitor` (`#4294`), `/road-excavation-tracker` (`#4295`), `/footpath-resolution` (`#4296`) | Level-3 workflows for streetlights, road trench permits, and encroached footpaths respectively. | Separate infrastructure domains; reused their validated architectural patterns (`imageMetadataStripper`, `sensitiveStorageGuardService`, `abuseGuard`, `UntranslatedBadge` fallback) without modifying those features. |

## 2. User Journey & 5-Tier Jurisdiction & Escalation Mapping

Open `/traffic-signal-junction-safety` (aliases `/junction-safety-coordinator`, `/services/traffic-signal-junction-safety`, or `/learn/traffic-signal-junction-safety`):

1. **Tab 1 — Junction Faults & Authority Map:**
   - Select State/UT, junction road/signal custodian (`municipal`, `state_pwd`, `national_highway`, `district_road`, `institutional`, `unknown`), incident category (`signal_blackout`, `conflicting_signal_phases`, `flashing_or_stuck_signal`, `unsafe_pedestrian_crossing`, `damaged_pole_or_wiring_hazard`, `repair_status_discrepancy`), and observation time window (`morning_peak`, `midday_offpeak`, `evening_peak`, `night_hours`, `continuous_observed`).
   - Log schematic observations across `north`, `south`, `east`, `west` signal arms and `pedestrian` crossings, tick the 4 sidewalk safety checks, enter time-bounded dates (`observationDate`, `reportedDate`, `recheckedDate` checked against the 14-day active window), select repair progression, and enter neutral facts (blocking Aadhaar, PAN, phones, emails, credentials, and vehicle registration numbers).
   - Evaluates **conflicting traffic directions** and **immediate 112 escalation boundaries** (e.g. simultaneous green lights or exposed electrical/pole hazards) without claiming live controller telemetry or statutory rulings.
   - Displays separated 5-tier authority cards:
     - **Municipal (`municipal`):** Brihanmumbai Municipal Corporation (`portal.mcgm.gov.in`, helpline `1916`), Greater Chennai Corporation PGR (`erp.chennaicorporation.gov.in`, helpline `1913`), BBMP (`bbmp.gov.in`, `partial`), MCD (`mcdonline.nic.in`, `conflicting` due to multi-agency Delhi road ownership). Notes where City Traffic Police coordinate signal controllers.
     - **District (`district`):** District Road Safety Committee / Collectorate / PWD Division (`url: null`, `verificationStatus: 'missing'` — never fabricates unverified district control-room phonebooks).
     - **State / UT (`state`):** Maharashtra Aaple Sarkar (`partial`), Tamil Nadu CM Cell (`partial`), Karnataka iPGRS (`verified`) & DULT (`partial`), Delhi PWD (`verified`) & PGMS (`verified`), UP Jansunwai (`verified`), West Bengal (`partial`). Unlisted States/UTs trigger an explicit unavailability alert.
     - **Central (`central`):** ERSS `112` (`112.gov.in` for immediate life-safety emergencies), MoRTH (`morth.nic.in`), NHAI (`nhai.gov.in` for National Highway junctions), Smart Cities ITMS (`smartcities.gov.in`, `partial`), DEPwD (`disabilityaffairs.gov.in`), CPGRAMS (`pgportal.gov.in` for central bodies/NHAI only), and Central RTI (`rtionline.gov.in`, explicitly marked `unsupported` for municipal/state signal repair requests).
     - **Institutional (`institutional`):** University campuses, cantonments, hospitals, port trusts, metro station plazas, and industrial estates (`url: null`, `partial`).
2. **Tab 2 — Official Sources, Configurable Freshness & Appeals:**
   - Search by plain-language phrase/synonym (`blackout`, `conflicting`, `crossing`, `audible`, `112`, `1913`, `1916`), State/UT, authority tier, category, verification status, freshness state, or record ID (`TSJ-...`).
   - Deterministic sorting (`relevance`, `authority_tier`, `last_verified_desc`, `id_asc`) with explicit ranking explanation.
   - Toggleable **Configurable Volatility Review Intervals** panel allowing users/maintainers to inspect or adjust freshness thresholds per tier (`repair_status_advisory`, `grievance_helpline`, `signal_sop_standard`, `accessibility_standard_guideline`, `statutory_national_policy`).
   - Every record separates `Official requirement / scope`, `Explanatory coordination tip (non-statutory)`, `Community observation boundary`, `Maintainer note`, and `Scope limitation`.
   - Zero-PII public correction & classification appeal form (`POST /api/traffic-signal-junction-safety/corrections`) issuing receipt `TSJ-COR-XXXX-XXXX`.
   - Server-authorized Maintainer Review Queue & Append-Only Audit Log (`JunctionSafetyReviewQueue.jsx`).
3. **Tab 3 — Private Checklist & Evidence Prep:**
   - Interactive 6-item safety-first checklist (`DEFAULT_CHECKLIST_ITEMS`).
   - Browser-only evidence validation (`JPG`, `JPEG`, `PNG`, `WEBP`, `PDF`, max 2 MB, max `3000×3000` px) via magic-byte verification, PNG IHDR dimension checks, executable/HTML/SVG rejection, and raster EXIF/GPS/comment metadata stripping (`canvas` redraw + `stripJpegMetadataBytes` / `stripPngMetadataBytes`). Discloses remaining visual/PDF exposure (vehicle plates, faces, street signs, PDF metadata).
   - Per-user isolated `localStorage` draft storage (`chs_traffic_signal_junction_safety_v1`, scoped per `user:<id>` vs `guest` and guarded by `sensitiveStorageGuardService.js`) plus JSON backup export/restore (stripping untrusted imported references).
4. **Tab 4 — Editable Summary & External Handoff:**
   - Auto-generated neutral observation summary containing incident category, time-bounded observation dates & window, junction arm & conflicting-direction observations, repair status, escalation boundary, evidence metadata inventory, and current verified official citations (strictly excluding stale, conflicting, missing, unsupported, or retired entries).
   - Live PII/vehicle-plate guard blocks copying/exporting if identifiers are edited in.
   - Copy, `.txt` download, and print are gated behind a mandatory human-review confirmation checkbox (`onCopy` protected). External links explicitly indicate `(leaves Civic Help Setu)`.

## 3. Data Provenance, Freshness Policy & Moderation Ownership

- **Catalog Owner:** Civic Help Setu Road Safety & Municipal Infrastructure Maintainers (`src/data/trafficSignalSafetyCatalog.js`, version `2026.12.1`, schema `1.0.0`).
- **Configurable Source Freshness Policy (`FRESHNESS_MAX_AGE_DAYS`):**
  - `repair_status_advisory`: **14 days** (active signal repair / traffic diversion advisories — e.g., `TSJ-MH-STAL-023` is visibly flagged stale and excluded from verified citations)
  - `grievance_helpline`: **30 days** (traffic police & municipal grievance portals)
  - `signal_sop_standard`: **60 days** (corridor signal SOPs & agency boundaries)
  - `accessibility_standard_guideline`: **90 days** (audible pedestrian signals, tactile crossings)
  - `statutory_national_policy`: **180 days** (central ministry and RPwD/ERSS portals)
- **Ingestion & Deduplication:** `ingestSignalSafetyCatalog()` validates schema version, stable IDs (`^TSJ-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$`), strict calendar dates (`publicationDate <= lastVerifiedDate`), HTTPS-only URLs without credentials, enumerations, and all 5 separated description fields; collapses exact duplicates cleanly and rejects conflicting duplicate IDs.
- **Moderation & Audit Governance:**
  - Server-side Clerk JWT + `publicMetadata.role === 'admin'` + `publicMetadata.jurisdiction` checks (`authorizeMaintainer` + `isJurisdictionPermitted`). Email and display name are never trusted for privilege checks.
  - Review transitions (`approve`, `correct`, `needs_correction`, `mark_conflicting`, `retire`, `reopen`) enforce optimistic `expectedRevision` matching (`409` on conflict) and write field-level diffs (`computeRecordDiff`), `reviewer` (who), `changes` (what), `at` (when UTC ISO), and `reason` (why) to append-only `trafficSignalSafetyAudit`.
  - Public write endpoint `/api/traffic-signal-junction-safety/corrections` enforces IP-keyed rate limiting (`12 req / 60s`), `16 KB` payload cap, PII/vehicle-plate screening, and single-flight deduplication.

## 4. Privacy, Known Limitations & Security Controls

- **Zero-account, private-by-default:** Citizens need no account to inspect authorities, log time-bounded observations, prepare stripped local evidence, or export summaries.
- **No automated filing / clear escalation boundaries:** Civic Help Setu never files 112 emergencies or Traffic Police/municipal tickets; external links state `(leaves Civic Help Setu)`.
- **Language boundary:** UI labels translate cleanly across `en`, `hi`, `bn`, and `ta` while official requirements and legal/portal citations remain in authoritative English with fallback status disclosure (no silent machine translation).
- **Known limitations:**
  - Schematic intersection diagram does not perform live GPS tracking or integrate with live Traffic Police SCATS/ITMS controller telemetry.
  - Vehicle registration numbers, faces, and street signs inside photo pixels and PDF document metadata properties cannot be automatically redacted in-browser and require manual review before external upload.
  - District Road Safety Committee / District PWD directories remain explicitly marked `missing` until verified per district.
  - In-memory rate limiting runs per warm serverless instance; edge/distributed WAF limits are recommended in production.

## 5. Migration & Rollback Strategy

- **Additive Storage & Routes:**
  - Browser drafts live under `localStorage` key `chs_traffic_signal_junction_safety_v1` with `schemaVersion: 1` and per-user scopes (`guest`, `user:<id>`), leaving existing `/signal-outage-reports`, `/traffic-signal-outages`, `/learn/pedestrian-crossing-signal-fault-hub`, `/road-safety`, and `/road-sign-inspections` untouched.
  - Server collections `trafficSignalSafetyReviews`, `trafficSignalSafetyCorrections`, and `trafficSignalSafetyAudit` deny all direct client SDK access (`allow read, write: if false`) in `firebase/firestore.rules`.
- **Zero-Risk Rollback:**
  1. Revert the `#4300` feature branch commit(s) to remove `/traffic-signal-junction-safety` routing, navigation entries, and `/api/traffic-signal-junction-safety` handler without affecting existing signal outage, crossing hub, or road safety workflows.
  2. Retain `trafficSignalSafetyAudit` and `trafficSignalSafetyCorrections` in Firestore as read-only audit records; no destructive data migration or backfill is required.
  3. Exported `.txt` summaries and `.json` checklists remain self-contained for users offline.

## 6. Measurable Acceptance Checks

| Dimension | Measurable Criterion | Verification Method |
|-----------|----------------------|---------------------|
| Correctness | 100% of `SIGNAL_SAFETY_SOURCE_CATALOG` passes `ingestSignalSafetyCatalog()` with zero invalid/duplicate records; conflicting duplicates, invalid calendar dates (`2026-02-29`), future dates, unsafe URLs, and missing fields rejected; stale records excluded from verified citations; conflicting green phases trigger `immediate_112_candidate` boundary; 14-day time bound checked | `src/services/trafficSignalSafetyEngine.test.js` & `src/data/trafficSignalSafetyFixtures.js` |
| Privacy & Security | Zero Aadhaar/PAN/phones/emails/passwords/OTPs/vehicle plates accepted in notes, drafts, corrections, appeals, or summaries; raster EXIF stripped; executables/HTML/SVG rejected; per-user isolated drafts; Clerk JWT `admin` + jurisdiction scoping + rate limits (`429`) + `409` concurrency check + audit diffs | `src/services/trafficSignalSafetyEvidenceService.test.js`, `tests/traffic-signal-junction-safety-api.test.js`, `npm run lint:security` |
| Accessibility | Single `<h1>`, paired `<label htmlFor>`, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"`, `role="alert"`, responsive grids (`360px`/`768px`/`1280px`) with zero horizontal overflow, reduced-motion support | `src/features/trafficSignalSafety/JunctionSafetyCoordinator.test.jsx`, `src/pages/TrafficSignalJunctionSafetyPage.test.jsx` |
| Resilience & Regression | Graceful handling of `loading`, `empty`, `partial_offline`, `network_error`, and `server_error` (`503`); existing `/signal-outage-reports`, `/traffic-signal-outages`, `/learn/pedestrian-crossing-signal-fault-hub`, `/road-safety`, `Navbar`, `Services`, `RouteMetadata`, `ROUTE_PATTERNS`, `STORAGE_INVENTORY_ALLOWLIST`, `locales`, and `api/[...path].js` remain intact | `tests/traffic-signal-junction-safety-regression.test.jsx`, `npm test`, `npm run contracts:check`, `npm run build` |

## 7. Issue #4320 verification and local routing

The existing #4300 workspace already provides the integrated route, private checklist, source directory, review queue and external handoff. Issue #4320 extends that workflow with explicit district and municipal selection. State selection alone does not establish municipal ownership. Where local coverage is unavailable, the workspace shows the remaining applicable tiers and directs the resident to verify the local authority. Selecting a different state or district clears dependent selections.

Source corrections must retain the original official host when one is recorded. Changing a URL or official guidance requires a verification date and the current review revision. Invalid stored URL overrides cannot be presented as verified. A linked correction receipt can only be resolved for its own record while pending. Reviewers remain responsible for confirming source scope and accuracy.

Manual checks

- Select Maharashtra and Mumbai, then change the district. Confirm Mumbai-specific links disappear unless the new location matches their scope.
- Select an unlisted local area or restore an older draft without a district. Confirm the interface does not invent a local authority.
- Mark a single approach as green and then mark an orthogonal approach green. Confirm the conflicting-direction warning appears for the latter. Immediate danger should be reported through the official emergency channel.
- Attempt an off-domain source correction, a stale revision or a receipt linked to another record. Confirm the server rejects it.
- Review and export a summary. Confirm citations and location reflect the selection and no report is filed automatically.

No storage migration is required. Older drafts may lack local fields and remain usable with an unselected locality. Revert the #4320 changes to restore the previous behavior without deleting audit records or drafts. Run the focused engine, evidence, coordinator, API and regression tests before deployment. Live authority coverage and real authentication and Firestore behavior still require deployment-environment verification.
