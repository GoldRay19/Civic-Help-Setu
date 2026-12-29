# Public Government School Meal Quality Inspection & Corrective Action Register (#5231)

## 1. Purpose & Boundaries

The **Public Government School Meal Quality Inspection and Corrective Action Register** provides an auditable, versioned register for published school meal inspection summaries, food-safety observations, corrective actions (requiring explicit owners and due dates), follow-up verification visits, and separated parent/community observations.

- **Complements #4289 (`schoolMealOversight`)**: Parents and School Management Committee (SMC) members looking to compare daily served menus and prepare 5-tier oversight checklists are cross-linked to `/school-midday-meal-oversight`, while `#5231` focuses on versioned inspection registers, corrective action accountability, follow-up tracking, stale-source flagging, and audit history at `/school-meal-inspection-register`, `/services/school-meal-inspection-register`, and `/learn/5231-public-government-school-meal-quality-inspection`.
- **Non-Government Portal**: Civic Help Setu is an independent civic register and preparation tool. It never presents itself as a government portal, never auto-submits complaints or regulatory actions, and never claims eligibility, approval, or guaranteed enforcement.

## 2. Data Ownership & Provenance

- **Catalog Owner**: School Nutrition & Food-Safety Register Maintainers own [catalog.js](file:///Users/divya/Documents/Civic-Help-Setu/src/features/5231-public-government-school-meal-quality-inspection/catalog.js) (`CATALOG_VERSION = '2026.12.5231'`).
- **Primary Source Traceability**: Every official published record traces to an `https://` primary government, statutory, regulator, or education department portal (such as PM POSHAN `pmposhan.education.gov.in`, FSSAI `fssai.gov.in` / `foscos.fssai.gov.in`, and state Food Safety / Basic Education portals), alongside `publicationDate`, `dateSource`, `lastVerified`, and `lastVerifiedSource`.
- **Four-Tier Separation**:
  1. `official_public` — Published inspection summary or statutory monitoring framework.
  2. `explanatory_guidance` — Plain-language procedural aid (non-statutory).
  3. `community_observation` — Unverified parent/SMC/community observations or correction requests, kept strictly separate from official findings.
  4. `private_note` — Local-only user notes/reminders/evidence metadata, never rendered in public endpoints or audit exports.
- **Version Lineage**: `supersedeRecord()` increments `version`, appends a snapshot to `previousVersions`, links `supersedesRecordId` / `supersedingRecordId` and `amendments`, and preserves chronological `changeHistory` without erasing history.

## 3. Source-Review Cadence & Freshness Thresholds

Freshness is evaluated deterministically via `isStale()` and `getStaleThresholdMessage()` against configurable per-record-type windows (`FRESHNESS_WINDOWS_DAYS`):

| Record Type | Review Cadence / Max Age |
|---|---|
| `community_observation` | 30 days |
| `corrective_action_order` | 45 days |
| `food_safety_observation` | 60 days |
| `follow_up_visit` | 60 days |
| `inspection_summary` | 90 days |
| `amendment_notice` | 90 days |

Records with missing, invalid, future-dated, or expired `lastVerified` dates are automatically flagged **Stale** (unless already `resolved` or `archived`), and `computeMissingFields()` / `detectConflicts()` surface incomplete fields or open status/deadline contradictions transparently.

## 4. Moderation Responsibilities & Server Authorization

- **Server-Side Enforcement** ([school-meal-inspection-register.js](file:///Users/divya/Documents/Civic-Help-Setu/api/_lib/handlers/school-meal-inspection-register.js)):
  - **Public routes**: `GET /api/school-meal-inspection-register/records` (redacted public projections + aggregations; gracefully falls back to bundled records when DB is unavailable) and `POST /api/school-meal-inspection-register/observations` (rate-limited, single-flight-deduplicated, PII-rejecting queue for unverified observations and correction requests).
  - **Staff-only routes** (`/queue`, `/audit`, `POST /records`, `POST /moderate`): Authenticated exclusively via verified Clerk JWT metadata (`defaultVerifyApprovalActor`), requiring `inspector` or `admin` role and server-side jurisdiction scoping (`isJurisdictionPermitted`). Spoofed client headers (e.g., `x-user-role`) are ignored (`401`/`403`).
  - **Optimistic Concurrency**: `POST /records` checks `expectedVersion` inside a Firestore transaction (`409 Conflict` on stale writes) and appends entries to `schoolMealInspectionAudit`.
- **Moderation Rules**: Moderators verify source URLs, confirm jurisdiction-authority mapping, ensure zero child PII, and review community observations (`corroborated_note`, `needs_clarification`, `resolved`, `dismissed`) without silently converting unverified allegations into official findings.

## 5. Privacy, Child-Identity Protection & Limitations

- **Zero Child Identity**: `SENSITIVE_PATTERNS` and `validateRecord()` reject and redact Aadhaar-like 12-digit IDs, PANs, phone numbers, email addresses, child/student names with class/section/std, roll/admission/student IDs, and school ID codes across titles, localities, observations, corrective actions, follow-ups, reminders, filenames, and public API/audit payloads.
- **Evidence Privacy**: Uploads (`.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`, max `5 MB`) block `.svg`/`.html`/script/executable extensions and scan filenames for PII. Raster images strip EXIF metadata locally via HTML `<canvas>` when supported; PDFs display an explicit warning that internal document metadata is not stripped in-browser. Evidence stays **private by default** on the user's device; raw file bytes are never transmitted or written to `localStorage`.
- **Limitations**:
  - Bundled records represent statutory frameworks and illustrative workflow fixtures — Civic Help Setu does not mirror live state food-safety inspection databases.
  - Rate limiting and single-flight deduplication in serverless handlers operate per runtime instance.
  - Local custom drafts and user-entered reminders stored under `chs_school_meal_inspection_register_v1` (allowlisted with `consentRequired: true`) are shared-device local unless cleared by the user.

## 6. Migration & Rollback Steps

- **Storage & Schema Versioning**:
  - Record schema uses `REGISTER_SCHEMA_VERSION = 1`; browser persistence uses `STORAGE_KEY = 'chs_school_meal_inspection_register_v1'` scoped by user/guest ID inside `STORAGE_INVENTORY_ALLOWLIST`.
  - Future schema changes must increment `SCHEMA_VERSION` and provide a pure reader-side migrator in `storage.js` without mutating existing records destructively.
  - Firestore collections (`schoolMealInspectionRecords`, `schoolMealInspectionObservations`, `schoolMealInspectionAudit`) are locked to Admin SDK server routes (`allow read, write: if false;` in `firebase/firestore.rules`).
- **Rollback**:
  1. Remove the `"school-meal-inspection-register"` route entry in `api/[...path].js` and the route entries in `src/App.jsx`, `src/components/Navbar.jsx`, `src/pages/Services.jsx`, `src/components/RouteMetadata.jsx`, `src/utils/diagnostics.js`, and `src/learn/routes/5231-public-government-school-meal-quality-inspection.js`.
  2. Existing `#4289` (`schoolMealOversight`) routes, API handlers, and Firestore audit collections remain completely unaffected.
