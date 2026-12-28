# Government School Building Safety and Essential Facilities Audit (#4290)

## 1. Repository Reconnaissance & Overlap Analysis

Before expanding and integrating this capability into Civic Help Setu, existing school and building-audit modules were inspected:

| Existing Module / Route | Current Behaviour | Why It Does Not Already Cover #4290 |
|-------------------------|-------------------|---------------------------------------|
| `src/features/schoolRepairMonitor/*` (`/learn/school-repair-monitor`, `#5439`) | Lightweight `/learn` note helper for Delhi & Maharashtra (`persistence: 'none'`), importing `DIMENSION_META`, `INSPECTION_DIMENSIONS`, and `evaluateSourceProvenance` from `governmentSchoolBuildingSafetySchema.js`. | Educational in-memory note flow only; lacks 7-dimension structured facility checklists, multi-state catalog search/filtering, local EXIF/PDF sanitization, persistent consent-gated drafts, classification appeals, and server-side maintainer governance. Preserved untouched. |
| `src/pages/SchoolDefectRegisterWorkspace.jsx` (`/school-defect-register`, `#1437`) | Ward-level school defect aggregate board and defect intake form. | Focuses on ward aggregate counters rather than an evidence-led 7-dimension facility checklist, 5-tier authority mapping, configurable source freshness blocking, or review-gated editable summary exports. |
| `src/pages/SchoolAuditQuestPage.jsx` (`/school-audit-quest`, `#3541`) | Untimed educational simulation game using fictional schools (`NON_INFERENCE_DISCLAIMER`). | Fictional learning game only; not an operational real-world checklist and authoritative source guide. |
| `src/pages/UpSchoolZoneSafetyAudit.jsx` (`/school-zone-safety`) & `src/services/upSchoolFacilityGapService.js` | Single-state (UP) school-zone traffic/perimeter safety board and Operation Kayakalp helpers. | Single-state traffic/perimeter scope without multi-state architecture, attachment metadata stripping, or source governance. |
| `src/pages/BuildingAccessibilityAuditWorkspace.jsx` (`/building-accessibility-audit`, `#2751`) | General public-building accessibility surveyor workflow. | Covers general building accessibility rather than public school classrooms, sanitation, drinking water, electrical safety, fire exits, ramps, and SMC/BEO/DEO repair follow-up. |
| Prior unwired draft in `src/features/government-school-building-safety/*` (`#4438`) | Disconnected schema/components with runtime bugs, ESLint errors, placeholder URLs, no routes, no API, no evidence sanitization, and no RBAC/audit UI. | Repaired and upgraded into an integrated, tested Civic Help Setu capability while maintaining backwards-compatible exports for `#5439`. |

## 2. User Journey & 5-Tier Jurisdiction Responsibilities

Open `/government-school-building-safety` (aliases `/school-building-safety-audit`, `/services/government-school-building-safety`):

1. **Discover & Verify Standards (`1. Standards & Authorities`):**
   - **Central (`central`):** Statutory baseline norms (RTE Act 2009, RPwD Act 2016, NDMA School Safety Policy, Jal Jeevan Mission, UDISE+ Know Your School, Samagra Shiksha, CPGRAMS/NCPCR).
   - **State / UT (`state`):** State Education Departments, PWD/Electrical Inspectorates, State Fire Services, and verified State grievance portals (`DL`, `UP`, `MH`, `TN`, `KA`, `HP`). Unlisted States/UTs show explicit `unavailable` cues rather than inventing URLs.
   - **District / Block (`district`):** DEO/BSA, BEO, DDMA, and PHED/Water Mission (direct officer phone/email rosters marked `unavailable` centrally so users verify on school notice boards).
   - **Municipal / Panchayat (`municipal`):** Urban Local Body school boards / Gram Panchayat VWSC (explicitly flagged `unavailable` where local ULB desks vary).
   - **Institutional (`institutional`):** School Head Teacher & School Management Committee (SMC) Composite School Grant register under RTE Section 21.
2. **Prepare 7-Dimension Checklist & Private Evidence (`2. 7-Dimension Checklist`):**
   - Assesses `classrooms`, `sanitation`, `drinkingWater`, `electricalSafety`, `fireExits`, `ramps`, and `repairFollowUp`.
   - Enforces neutral language, blocks Aadhaar/passwords/OTPs/payment/student PII, marks indicative automated classifications as explicitly appealable, and locally strips EXIF/GPS/XMP/IPTC/PDF-DocInfo metadata before accepting attachments (rejecting executables/active PDFs).
3. **Track Repair Follow-Up (`3. Repair Follow-Up`):**
   - Enforces lifecycle transitions (`canTransitionAuditStatus`), blocking direct `acknowledged -> resolved` without a documented site inspection or interim safety measure.
4. **Review, Save & Export (`4. Summary & Export`):**
   - Works without an account via consent-gated `localStorage` (`chs_gov_school_building_safety_v1`), JSON export/restore, printable layout, and an **editable** summary requiring user review before copy/download/share, plus explicit external-portal handoff warnings (`Leaves Civic Help Setu`).
5. **Corrections, Appeals & Maintainer Audit (`5. Corrections & Audit`):**
   - Public zero-PII correction & classification-appeal endpoint (`POST /api/government-school-building-safety/corrections`, rate-limited & single-flight protected).
   - Admin-only maintainer review & append-only field-diff audit trail (`GET/POST /api/government-school-building-safety/reviews`, `/review`, `/audit`, `/correction-decision`) enforced server-side via Clerk JWT `publicMetadata.role === 'admin'`.

## 3. Data Provenance, Freshness Policy, Ownership & Moderation

- **Provenance fields:** Every source record stores `id`, `title`, `issuingAuthority`, `jurisdictionLevel`, `jurisdiction`, `url`, `publicationDate` (`null` when unstated), `lastVerifiedDate`, `volatilityTier`, `availabilityState`, and `verificationStatus`.
- **Update ownership & moderation:** Maintainers holding verified `admin` role metadata (optionally scoped by `jurisdiction`) approve, correct, flag stale/conflicting, retire, or reopen records. Unreviewed public submissions remain `pending_review` and never overwrite live records directly.
- **Configurable freshness intervals:**
  - `repair_contact_route`: 30 days
  - `inspection_circular`: 90 days
  - `safety_guideline`: 180 days
  - `statutory_norm`: 365 days
  - Records exceeding their interval, missing/future-dated checks, or marked `unavailable`/`conflicting`/`retired` force `canPresentAsCurrentVerified = false`.
- **Known limitations:**
  - Direct district/block/ULB officer directories vary locally and are marked `unavailable` rather than scraped or guessed.
  - PDF XMP metadata packets cannot be fully stripped client-side without re-rendering pages; the UI warns users before external sharing.
  - Civic Help Setu never submits complaints directly to government portals.

## 4. Schema Migration & Rollback Strategy

- **Forward migration (`1.0.0` -> `1.1.0`):** `migrateAuditRecordToV110()` adds `stateCode`, `jurisdictionLevel`, `evidenceInventory`, `classificationAppeals`, `userReviewConfirmed`, and `observationOrigin` while retaining all `1.0.0` fields (`inspectionDimensions`, `status`, `statusHistory`, `sourceProvenance`).
- **Safe rollback (`1.1.0` -> `1.0.0`):** `rollbackAuditRecordToV100()` strips `1.1.0`-only metadata keys and restores `schemaVersion: '1.0.0'` without discarding core checklist readiness scores or status chronology.
- **Firestore collections:** `schoolBuildingSafetyReviews`, `schoolBuildingSafetyCorrections`, and `schoolBuildingSafetyAudit` are locked to server-only Admin SDK access (`allow read, write: if false;` in `firebase/firestore.rules`).

## 5. Measurable Acceptance Checks

| Domain | Measurable Check | Verification Target |
|--------|------------------|---------------------|
| Correctness | Ingestion rejects missing fields, invalid/future dates, non-HTTPS URLs, and duplicate IDs/fingerprints; stale/unavailable records set `canPresentAsCurrentVerified = false`; `ACKNOWLEDGED -> RESOLVED` blocked without inspection; deterministic ranking reproducible across runs. | `sourceUtils.test.js`, `complaintChannelUtils.test.js` |
| Privacy & Security | Zero Aadhaar/OTP/password/payment/student PII accepted in drafts, observations, summaries, or `/corrections`; EXIF/GPS stripped and executables rejected; cross-user `localStorage` isolation verified; Clerk `admin` role + jurisdiction scoping enforced server-side (`401`/`403`/`409`/`429`). | `governmentSchoolBuildingSafetyService.test.js`, `government-school-building-safety-api.test.js`, `accessControl.test.js` |
| Accessibility | Single `<h1>`, skip link, `<label htmlFor>` pairings, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"` announcements, `role="alert"` recovery messages, responsive grids without horizontal overflow. | `GovernmentSchoolBuildingSafetyPage.test.jsx` |
| Performance & Resilience | Lazy-loaded page chunk; graceful recovery for `loading`, `empty`, `partial_offline`, `network_error`, and `server_error`; low-bandwidth mode toggle. | `GovernmentSchoolBuildingSafetyPage.test.jsx`, `npm run build` |
| Maintainability | Zero ESLint and security-lint errors; all cross-layer regression checks (`MOCK_SERVICES`, `schoolRepairMonitor`, routes, diagnostics, storage guard, locales, Firestore rules) pass. | `npm run lint`, `npm run lint:security`, `government-school-building-safety-regression.test.jsx` |
