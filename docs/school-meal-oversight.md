# School Midday Meal Quality and Delivery Oversight Portal (#4289 / #4309)

## 1. Repository Reconnaissance & Overlap Analysis

Before expanding the `#4289` portal, existing midday meal and school nutrition modules across Civic Help Setu were audited and preserved untouched:

| Existing Module / Route | Current Behaviour | Why It Does Not Already Cover #4289 |
|-------------------------|-------------------|---------------------------------------|
| `src/data/recordWorkspaces/school-meal-service-record.js` (`/learn/workspaces/school-meal-service-record`, `#3172`) | Separates `department`, `school`, and `community` serving-day accounts, checks weekday/holiday rules via `dayOutcome()`, and tracks menu/follow-up arithmetic in memory (`persistence: 'none'`). | Does not provide a multi-state versioned authoritative source catalog with configurable volatility freshness windows, 5-tier authority mapping, EXIF-stripped evidence checks, editable reviewed summaries, or server-side maintainer moderation/appeal workflows. Its `dayOutcome()` rule is reused directly by `schoolMealOversightEngine.js`. |
| `src/data/nsoc26-guides/midday-meal-menu-quality-feedback.js` (`#4824`) | Static guide listing general steps, scenarios, and source hints for menu and meal quality feedback. | Lacks interactive calendar/menu/hygiene comparison, multi-state portal search/filtering, local sanitized file checks, or server-enforced correction/appeal handling. |
| `src/services/middayMealNutritionAuditService.js` (`#3279`) | Pure utility helpers for nutrition-audit record validation, PII redaction, and checklist progress. | Utility-only module with no UI, no multi-state catalog, no 5-tier jurisdiction routing, and no moderation API. |
| `src/services/issue3338SchoolMealSpecialDietAllergyGuideService.js` (`#3338`) | Procedural guide for individual child special-diet and food-allergy accommodation requests (distinguishing accommodation, social audit, food safety, and emergency `112`/`108` first response). | Addresses individualized medical/dietary accommodations rather than collective meal availability, dated menu adherence, hygiene observation logging, or source governance. |
| `src/data/evidenceRedactionScenarios/school-midday-meal-safety-report.js` | Synthetic Level-3 redaction practice scenario for hiding student roll numbers, parent phones, and worker UPI handles. | Practice training scenario only; not an operational oversight portal. |
| `src/features/schoolMealOversight/*` + `api/_lib/handlers/school-meal-oversight.js` (`#4309` baseline) | Minimal `/learn/school-meal-oversight` tool with 6 records for Himachal Pradesh and Uttar Pradesh, PNG-only preview, and basic root API review status. | Covered only 2 states in `/learn`, lacked `App.jsx`/`Navbar.jsx`/`Services.jsx` top-level integration, configurable volatility freshness tiers, 5-tier jurisdiction mapping, multi-format magic-byte evidence checks, editable summary review gate, per-user isolated `localStorage` draft persistence, automated classification appeals, field-diff audit logs, and multilingual UI strings. |

## 2. User Journey & 5-Tier Authority Boundaries

Open `/school-midday-meal-oversight` (aliases `/school-meal-oversight`, `/services/school-midday-meal-oversight`, or `/learn/school-meal-oversight`):

1. **Discover scheme scope & authority tier:** Confirm school type (Government, Government-aided, Special Training Centre, or Private unaided), select State/UT, and inspect 5-tier responsibilities:
   - **Institutional (`institutional`):** School Headmaster/Principal, meal in-charge, and School Management Committee (SMC) — notice-board weekly menu, serving calendar, substitution notes, tasting/serving logs (`partial` because school-level contacts vary).
   - **Municipal / Panchayat (`municipal`):** Gram Panchayat / Urban Local Body ward sanitation & potable water duties (`missing` because ward/panchayat contact rosters are not bundled centrally).
   - **District / Block (`district`):** Cluster/Block Education Officer (BEO), District Education Officer (DEO / BSA / Zonal DDE), District Food Safety Officer, and State/District RTI Public Information Officer (`missing` because district officer phone directories must be confirmed via State directories).
   - **State / UT (`state`):** Authoritative portals mapped for Delhi (`edudel.nic.in`, `pgms.delhi.gov.in`), Himachal Pradesh (`mdmhp.nic.in` marked `partial` with live-access caveat, `dit.hp.gov.in/cm-helpline/`), Maharashtra (`education.maharashtra.gov.in`, `aaplesarkar.mahaonline.gov.in`), Tamil Nadu (`tnschools.gov.in` marked `partial`, `cmcell.tn.gov.in`), Uttar Pradesh (`basiceducation.up.gov.in`, `jansunwai.up.nic.in`), and West Bengal (`wb.gov.in` marked `partial`). Unlisted States/UTs display an explicit `unavailable_state_specific` fallback to Ministry of Education / PM POSHAN without inventing URLs.
   - **Central (`central`):** Ministry of Education DoSE&L PM POSHAN guidelines (`2022-12-21`), RTE Act Section 21 SMC framework (`2009-08-27`), FSSAI Eat Right School (`2020-09-04`) and Food Safety Connect (`https://foscos.fssai.gov.in/`, `1800-11-2100`), Central RTI Online (`https://rtionline.gov.in/` — strictly for Central Ministry records, not school registers), CPGRAMS (`https://pgportal.gov.in/`), and NCPCR e-Baal Nidan (`https://ebaalnidan.nic.in/` — marked `unsupported` for routine menu checks).
2. **Verify dated menu, calendar & source freshness:** Stale, invalid, missing, or future-dated records are flagged visibly and `canPresentAsCurrentVerified` is forced `false`.
3. **Prepare private observations & local evidence:** Compare one serving day and one menu item at a time using `dayOutcome()` so differing community and school accounts stay `unresolved` (`conflict`). Hygiene observations (handwashing soap/water, food covering, utensils) never assert statutory violations.
4. **Edit, review & export:** Summary text is editable and locked behind an explicit review confirmation checkbox (`onCopy` and export buttons disabled until confirmed). External links explicitly indicate `(leaves Civic Help Setu)`.
5. **Follow up & appeal:** Log dated non-PII follow-up steps locally or submit a zero-PII `source_correction` or `classification_appeal` receipt (`MDM-COR-XXXX-XXXX`) to Civic Help Setu maintainers.

## 3. Data Provenance, Freshness Policy & Moderation Ownership

- **Provenance Ownership:** Education & Nutrition Content Maintainers own `src/data/schoolMealCatalog.js` (`SCHOOL_MEAL_CATALOG_VERSION = '2026.12.2'`). Every record stores `source.title`, `source.issuingAuthority`, `source.jurisdiction`, HTTPS `source.url`, `source.publicationDate` (`null` when unconfirmed), `source.lastVerifiedDate`, plus strictly separated `officialRequirement`, `explanatoryTip`, `maintainerNote`, and `limitationNotice`.
- **Configurable Freshness Intervals (`FRESHNESS_MAX_AGE_DAYS`):**
  - `portal_helpline`: 30 days
  - `state_grievance_portal`: 60 days
  - `menu_schedule_notice`: 90 days
  - `statutory_rules`: 180 days
- **Ingestion & Deduplication:** `importSchoolMealSourceBatch()` enforces stable IDs (`^MDM-[A-Z0-9]{2,6}-[A-Z0-9]{2,12}-\d{3}$`), strict calendar ISO dates, HTTPS-only URLs, enum checks, identical duplicate skipping, and hard rejection of conflicting duplicate IDs.
- **Moderation & Audit:** `/api/school-meal-oversight/review` and `/correction-decision` enforce Clerk JWT authentication + `publicMetadata.role === 'admin'` + server-side jurisdiction checks (`isJurisdictionPermitted`), optimistic concurrency (`expectedRevision`, HTTP `409`), and append-only audit documents in `schoolMealAudit/{auditId}` recording actor (`reviewer`), timestamp (`at`), `reason`, and field-level `changes` diff (`from` -> `to`). Retirement is terminal unless explicitly reopened.

## 4. Privacy Boundaries & Known Limitations

- **No Government Integration / No Auto-Filing:** Civic Help Setu never submits complaints to schools, state portals, FSSAI, or CPGRAMS.
- **Zero-PII Enforcement:** No form fields exist for student names, roll/admission numbers, parent phones, Aadhaar, or bank details. `scanForSensitiveInput()` warns in UI and blocks submissions on `/corrections`, `/review`, `/correction-decision`, and `sensitiveStorageGuardService` (`chs_school_meal_oversight_v1`).
- **Evidence Privacy & Remaining Exposure:** Allowed uploads (`.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf` up to 2 MB and 3000×3000 px) undergo magic-byte and PNG IHDR checks; executables/SVGs/HTML are rejected. Canvas re-encoding strips EXIF/GPS/camera tags from raster images where supported, while **visible pixels (faces, uniforms, school signboards)** remain visible unless manually redacted and **PDF internal metadata** is not stripped in-browser (explicit warning shown). Raw file bytes are never uploaded or stored in `localStorage`.
- **Browser Storage & Rate Limits:** Drafts in `chs_school_meal_oversight_v1` are isolated per `userId` / `guest` scope and require user-initiated save/clear; on shared devices, clear drafts and downloaded `.txt`/`.json` files after use. Rate limiting (`12` requests/minute) and single-flight deduplication in `api/_lib/abuseGuard.js` operate per serverless instance.

## 5. Schema Versioning, Migration & Rollback Strategy

- **Additive Design:** `#3172` (`/learn/workspaces/school-meal-service-record`), `#4824`, `#3279`, `#3338`, and `#4309` legacy root API endpoints (`GET/POST /api/school-meal-oversight`) remain backward-compatible.
- **Firestore Rules (`firebase/firestore.rules`):** `schoolMealOversightReviews/{recordId}`, `schoolMealCorrections/{receiptCode}`, and `schoolMealAudit/{auditId}` deny all direct client SDK reads/writes (`allow read, write: if false;`).
- **LocalStorage Namespace:** `chs_school_meal_oversight_v1` (`schemaVersion: 1`), allowlisted in `STORAGE_INVENTORY_ALLOWLIST` with `consentRequired: true`.
- **Migration & Rollback:** Increment `SCHOOL_MEAL_SCHEMA_VERSION` / `SCHOOL_MEAL_DRAFT_SCHEMA_VERSION` with reader-side migrators; use `retire` instead of deleting published IDs. Roll back by reverting the `#4289` feature commit without altering unrelated services or Firestore audit history.

## 6. Measurable Acceptance Checks

| Dimension | Measurable Acceptance Check |
|-----------|-----------------------------|
| Correctness | 100% of `SCHOOL_MEAL_SOURCE_CATALOG` passes `importSchoolMealSourceBatch()` with 0 errors/conflicts; stale/invalid/future/missing/conflicting records force `canPresentAsCurrentVerified: false`; 5 authority tiers mapped deterministically; `dayOutcome()` preserves conflicting accounts as unresolved. |
| Privacy & Security | 0 PII/student-roll tokens accepted on `/corrections` or `/review`; 0 raw upload bytes transmitted or persisted to `localStorage`; per-user draft isolation verified; Clerk `admin` role + jurisdiction scoping enforced server-side (`401`/`403`/`409`/`429`). |
| Accessibility | Single `<h1>`, paired `<label htmlFor>`/`id`, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"` status announcements, `:focus-visible` outlines, responsive grids with zero horizontal overflow at mobile/tablet/desktop widths. |
| Resilience & Performance | Lazy-loaded page & learn route chunk; graceful recovery for `loading`, `empty`, `partial_offline`, `network_error`, and `server_error` (`503`) using bundled authoritative records. |
| Maintainability | Pure shared engine (`schoolMealOversightEngine.js`) reused by UI and serverless API; backward-compatible `/learn/school-meal-oversight` and root API routes preserved; unit, API integration, accessibility, and regression suites pass cleanly. |
