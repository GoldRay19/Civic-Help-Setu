# Government Hospital Queue Transparency and Appointment Access Navigator (#4301)

## 1. Repository Inspection & Overlap Analysis

Before designing `#4301`, all existing hospital, OPD, medical-record, patient-rights, and queue modules in Civic Help Setu were inspected and left intact:

| Existing Module / Route | Current Behaviour | Why It Does Not Already Cover #4301 |
|-------------------------|-------------------|---------------------------------------|
| `/learn/public-hospital-department-opd-schedule-directory` (`src/features/public-hospital-department-opd-schedule-directory/Workspace.jsx`, `data.js`, `engine.js`) | Learn-only 12-item checklist where users type manual source records into a single unisolated `localStorage` draft. | Contains zero bundled multi-state authoritative appointment/token/OPD portals, no 5-tier jurisdiction separation, no volatility-based freshness gating, no accessibility/priority queue planner, no EXIF-stripped local evidence prep, no server RBAC review queue or audit trail, no `en/hi/bn/ta` labels, and no top-level `App.jsx`/`Navbar.jsx`/`Services.jsx` discovery. |
| `/learn/government-hospital-opd-cancellation-refund-policy` (`src/features/government-hospital-opd-cancellation-refund-policy/`) | Learn-only checklist scoped strictly to appointment cancellation and refund rules with user-entered source records. | Does not cover appointment booking channel comparison (ORS, eSanjeevani, state portals, walk-in tokens), token processes, OPD department schedule scope, accessibility desks, or multi-state authority escalation. |
| `/learn/senior-hospital-registration-assistance` (`src/features/5240-senior-hospital-registration/`) | Static 7-task registration preparation checklist with plain-text note download. | Has no persistent per-user draft, no authoritative source catalog/search, no freshness policy, no evidence preparation, and no server-backed review/appeal governance. |
| `/health-services` (`src/pages/HealthDirectoryPage.jsx`) & `/public-health-facility-board` (`src/pages/PublicHealthFacilityBoardPage.jsx`) | Generic directory (`HEALTH_SERVICES = []`) with 72h availability notes and a static facility worksheet. | Neither provides multi-state hospital appointment/token/OPD/accessibility workflows, 5-tier authority mapping, EXIF-stripped evidence handling, or server-moderated source curation. |
| `/learn/hospital-feedback-recovery` (`src/features/hospitalFeedbackRecovery/`) & `/hospital-grievance-escalation` (`src/pages/HospitalGrievanceEscalationGuidePage.jsx`) | Post-visit feedback (Mera Aspataal / CPGRAMS) and static hospital grievance worksheet. | Focused on post-visit feedback rather than pre-visit appointment channels, token transparency, department schedules, accessibility accommodations, or moderated multi-state catalogs. |
| `/patient-rights-workflow`, `/clinical-establishment-explorer`, `/public-hospital-medical-record-copy-request`, `/public-hospital-referral-follow-up`, `/learn/discharge-continuity-simulator` | Scoped to medical record copies, private/clinical establishment billing audits (CEA 2010), referral follow-ups, and fictional discharge learning. | Separate clinical-rights/records workflows; none addresses government hospital OPD queue transparency and appointment access. |
| `/office-queue-observatory`, `/counter-appointments`, `/queue-token-fairness`, `/learn/district-queue-access` | Civic facilitation office counters (`CIVIC_OFFICES` collectorates/tehsils/RTOs). | Built for non-hospital administrative counters, lacking MoHFW/ORS/ABDM/eSanjeevani/hospital governance tiers, medical emergency boundaries, and patient-PII protections (ABHA/MRN/UHID). |

### Reused Repository Utilities
- `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)
- `src/services/piiLeakageGuardService.js` (`inspectStringForPII`)
- `src/services/sensitiveStorageGuardService.js` (`inspectStorageWrite`, `STORAGE_INVENTORY_ALLOWLIST`)
- `src/utils/imageMetadataStripper.js` (`stripJpegMetadataBytes`, `stripPngMetadataBytes`)
- `src/utils/translationCoverage.js` (`getServiceFallbackStatus`)
- `api/_lib/handlers/agent-approval-inbox.js` (`defaultVerifyApprovalActor`), `api/_lib/firebaseAdmin.js`, `api/_lib/abuseGuard.js`

---

## 2. User Journey & 5-Tier Jurisdiction Mapping

Open `/hospital-queue-navigator` (aliases `/government-hospital-queue-navigator`, `/services/hospital-queue-navigator`, or `/learn/hospital-queue-navigator`):

1. **Tab 1 — Queue, Appointments & Authority Map:**
   - Choose State/UT, hospital governing category (`central_autonomous_institute`, `state_medical_college`, `district_hospital`, `municipal_hospital`, `community_primary_centre`, `unknown`), appointment channel (`online_ors_portal`, `state_or_hospital_portal`, `walk_in_counter_token`, `esanjeevani_teleconsultation`, `priority_assist_counter`, `followup_referral_desk`), department scope, queue/access concern, and accessibility focus.
   - Review the 5 schematic OPD access checkpoints (`Pre-visit booking/notice`, `Registration & token cut-off`, `Waiting area & callout`, `Department OPD schedule & holiday board`, `Helpdesk & Grievance Officer display`), 4 accessibility checks (`Step-free entrance, ramps & lift`, `Wheelchair / priority desk`, `Visual & audible token callout`, `Multilingual signage & helpdesk`), follow-up dates, and neutral notes (blocking patient names, Aadhaar, 14-digit ABHA IDs, hospital UHID/MRN, phones, emails, and credentials).
   - Displays separated 5-tier authority responsibilities:
     - **Institutional (`institutional`):** Hospital Medical Superintendent, OPD Registration Counter, Patient Facilitation Desk, and autonomous institute rules (e.g. `https://aiims.edu/`).
     - **Municipal (`municipal`):** Municipal Corporation health hospitals, maternity homes, and dispensaries (`BMC`, `GCC`, `BBMP`, `MCD`).
     - **District (`district`):** District Civil Surgeon / CMO & Rogi Kalyan Samiti — explicitly marked `missing` (`url: null`) where district phonebooks are unavailable locally.
     - **State (`state`):** State Health Departments & State Grievance Portals (`Maharashtra`, `Tamil Nadu`, `Karnataka`, `Delhi`, `Uttar Pradesh`, `West Bengal`).
     - **Central (`central`):** National digital portals & policy (`ORS`, `MoHFW`, `Clinical Establishments Patients' Rights Charter`, `eSanjeevani`, `ABDM`, `DEPwD`, `CPGRAMS`).
2. **Tab 2 — Official Sources & Appeals:**
   - Search by plain-language phrase (with healthcare/OPD synonyms), State/UT, authority tier, category, record ID, verification status, and freshness state.
   - Deterministic sorting (`relevance`, `authority_tier`, `last_verified_desc`, `id_asc`) with explicit ranking explanation and context-preserving `Reset filters`.
   - Separates `officialRequirement`, `explanatoryTip`, `communityObservationBoundary`, `maintainerNote`, and `limitationNotice`.
   - Flags stale records visibly and excludes stale/unverified/missing records from current verified citations (`canPresentAsCurrentVerified: false`).
   - Supports zero-PII source corrections and classification appeals (`POST /api/hospital-queue-navigator/corrections`) plus server-enforced maintainer review & audit queue (`HospitalSourceReviewQueue`).
3. **Tab 3 — Private Evidence & Checklist:**
   - Account-free checklist, pre-upload retention/exposure disclosure, magic-byte & dimension validation (`<= 2 MB`, `.jpg/.jpeg/.png/.webp/.pdf`), raster EXIF stripping (`canvas` redraw / binary strip), remaining visual/PDF exposure warnings, per-user isolated `localStorage` (`chs_hospital_queue_navigator_v1`), and JSON checklist export/import.
4. **Tab 4 — Editable Summary & Export:**
   - Generates a structured neutral summary (category, channel, department, dates, checkpoints, accessibility checks, evidence metadata inventory, and verified official citations) requiring user review confirmation before copying, downloading `.txt`, or printing.

---

## 3. Data Provenance, Freshness Policy & Moderation Ownership

- **Schema & Catalog:** Versioned schema (`1.0.0`) and catalog (`2026.12.1`) with stable IDs (`HQN-<STATE_OR_IN>-<AUTH>-<NNN>`). Exact duplicate IDs collapse cleanly; conflicting duplicates fail ingestion.
- **Configurable Freshness Intervals (`FRESHNESS_MAX_AGE_DAYS`):**
  - `opd_schedule_token_notice`: **14 days**
  - `appointment_channel_helpline`: **30 days**
  - `hospital_accessibility_sop`: **60 days**
  - `national_policy_framework`: **180 days**
- **Moderation & Audit Governance:**
  - Server-side Clerk JWT + `publicMetadata.role === 'admin'` + `publicMetadata.jurisdiction` checks (`authorizeMaintainer` + `isJurisdictionPermitted`). Email and display name are never used for privileges.
  - Review transitions (`approve`, `correct`, `needs_correction`, `retire`, `reopen`) enforce optimistic `expectedRevision` matching (`409` on conflict) and write field-level diffs, reviewer ID, UTC timestamp, and reason to `hospitalQueueNavigatorAudit`.
  - Public write endpoint `/api/hospital-queue-navigator/corrections` enforces IP-keyed rate limiting (`12 req / 60s`), `16 KB` body limit, PII blocking, and single-flight deduplication.

---

## 4. Privacy, Known Limitations & Security Controls

- **Zero-account & zero-patient-PII:** No login is required for discovery, checklist saving, evidence preparation, or summary export. Blocks Aadhaar, ABHA IDs, hospital UHID/MRN numbers, phone numbers, emails, PAN, UPI handles, and OTPs/passwords.
- **No appointment booking or government filing:** Civic Help Setu never books appointments, reserves tokens, or files complaints. External links clearly display `(leaves Civic Help Setu)`.
- **Emergency boundary:** Prominent notice directing emergencies to hospital casualty or `112` / `108`.
- **Language boundary:** Genuine UI translations in `en`, `hi`, `bn`, and `ta` alongside `UntranslatedBadge` disclosure so legal and procedural guidance stays in English without silent machine translation.
- **Known limitations:**
  - Does not fetch live hospital OPD queue wait times, token availability, bed counts, or clinician attendance.
  - Visual content in photos (faces, printed token slips with names/UHIDs, prescriptions) and PDF metadata properties cannot be automatically redacted in-browser and require manual review.
  - District CMO/Civil Surgeon directories and per-hospital token cut-off circulars remain marked `missing` or `partial` until verified.
  - Serverless rate limiting is per warm instance; edge/WAF limits are recommended in production.

---

## 5. Migration & Rollback Strategy

- **Schema & Storage Compatibility:**
  - Browser drafts use dedicated `localStorage` key `chs_hospital_queue_navigator_v1` with `schemaVersion: 1` and per-user scopes (`guest`, `user:<id>`), leaving existing hospital routes (`/learn/public-hospital-department-opd-schedule-directory`, `/health-services`, `/hospital-grievance-escalation`, `/patient-rights-workflow`) untouched.
  - Firestore collections `hospitalQueueNavigatorReviews`, `hospitalQueueNavigatorCorrections`, and `hospitalQueueNavigatorAudit` are locked against direct client reads/writes in `firebase/firestore.rules`.
- **Zero-Risk Rollback:**
  1. Revert the feature branch commit(s) to remove `/hospital-queue-navigator` and `/api/hospital-queue-navigator` cleanly without affecting any prior route or service.
  2. Retain `hospitalQueueNavigatorAudit` and `hospitalQueueNavigatorCorrections` in Firestore as read-only audit records if already deployed; no destructive migration is needed.
  3. Users' exported `.txt` summaries and `.json` checklists remain readable offline.

---

## 6. Measurable Acceptance Checks

| Dimension | Measurable Criterion | Verification Method |
|-----------|----------------------|---------------------|
| Correctness | Strict schema/URL/ISO-date validation rejects invalid records & conflicting duplicate IDs; stale records blocked from verified citations; 5-tier jurisdictions separated | `src/services/hospitalQueueNavigatorEngine.test.js` & `src/data/hospitalQueueNavigatorFixtures.js` |
| Privacy & Security | Zero Aadhaar/ABHA/MRN/phone/email/credential leakage in notes/drafts/corrections/exports; raster EXIF stripped; executables/HTML/SVG rejected; per-user isolated drafts; server Clerk RBAC + jurisdiction scoping + rate limit + `409` concurrency check | `src/services/hospitalQueueNavigatorEvidenceService.test.js`, `tests/hospital-queue-navigator-api.test.js`, `npm run lint:security` |
| Accessibility | Single `<h1>`, paired `<label htmlFor>`, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"`, `role="alert"`, responsive grids (`360px`/`768px`/`1280px`) with zero horizontal overflow | `src/features/hospitalQueueNavigator/Navigator.test.jsx`, `src/pages/HospitalQueueNavigatorPage.test.jsx` |
| Resilience & Regression | Explicit `loading`, `empty`, `partial_offline`, `network_error`, and `server_error` (`503`) recovery; existing hospital/OPD/queue routes, `Navbar`, `Services`, `RouteMetadata`, `locales`, `diagnostics`, and `api/[...path].js` stay green | `tests/hospital-queue-navigator-regression.test.jsx`, `npm test`, `npm run build` |
