# Public Utility Meter Reading and Estimated Bill Correction Evidence Workspace (#4351)

> **Related Extension (#6124):** Electricity Meter Replacement Notice and Consumption Dispute Evidence lives inside Tab 3 of this workspace (`/utility-meter-evidence?tab=replacement`). See [`docs/electricity-meter-replacement-dispute-workspace.md`](./electricity-meter-replacement-dispute-workspace.md) for its data model, provenance rules, redaction helpers, and QA checklist.

## 1. Existing Codebase Review & Gap Confirmation
Before implementing this feature, the existing repository was audited:
- `src/pages/WaterMeterDisputeWorkspace.jsx` & `src/services/waterMeterDisputeService.js` (#1407) handle only 3 municipal water boards (`PMC_PUNE`, `DJB_DELHI`, `BWSSB_BENGALURU`) with single-metric spike ratios, without electricity DISCOMs, statutory CGRF/Ombudsman stages, inspection tracking, source-review queues, or byte-level file validation.
- `src/pages/WaterBillVisualizerPage.jsx` focuses on two-period water tariff cost breakdowns.
- `src/pages/ElectricityConsumerWorkspace.jsx` focuses on Electricity Rule 11 SoP outage compensation, disconnection legality, and CGRF petition templates rather than multi-utility chronological reading vs. estimated-bill evidence preparation.
- `src/services/attachmentSafeUploadService.js` (#2845) provides client-side magic-byte validation, EXIF/XMP/IPTC stripping, PDF active-content blocking, and SHA-256 deduplication, and is reused directly.

**Conclusion:** No existing Civic Help Setu capability unified electricity and municipal water chronological meter reading vs. estimated-bill comparison, inspection records, multi-tier grievance stages, safe metadata-stripped evidence indexing, primary source governance, and registration-free cited export.

## 2. Provenance & Maintenance Ownership
- **Feature Owner:** Civic Help Setu Utilities & Consumer Grievances Maintainers (`GoldRay19` / core maintainers).
- **Schema Versions:**
  - Workspace & Draft Schema: `utility-meter-evidence/v1`
  - Source Registry Schema: `utility-source-registry/v1`
- **Primary Authorities Covered:**
  - **Central:** Ministry of Power & CEA (`powermin.gov.in`, `cea.nic.in`), Department of Consumer Affairs / NCH 1915 (`consumerhelpline.gov.in`).
  - **State:** MERC (`merc.gov.in`), DERC (`derc.gov.in`), UPERC (`uperc.org`).
  - **District:** Consumer Grievance Redressal Forums (CGRF) & Electricity Ombudsman offices.
  - **Municipal:** Delhi Jal Board (`delhijalboard.delhi.gov.in`), BMC Hydraulic Engineer (`portal.mcgm.gov.in`), BWSSB (`bwssb.karnataka.gov.in`), PMC (`pmc.gov.in`).
  - **Institutional:** DISCOM Meter Testing Labs & NABL-Accredited Laboratories (`nabl-india.org`).
- **Source Governance Rules:**
  - Every source records `sourceName`, `authority`, `authorityLevel`, `jurisdiction`, `utilityType`, `url` (`https://` official domain), `issueDate`, `lastCheckedAt`, and `reviewIntervalDays` (30–120 days).
  - `binding_requirement` is separated from `explanatory_note` and `unverified_submission`.
  - Stale dates, reported conflicts, missing fields, and `awaiting_verification` items raise explicit caution banners.

## 3. Moderation Policy, Corrections & Appeals
- Public visitors and signed-in citizens can submit source staleness, conflict, broken-URL, or jurisdiction flags (`POST /api/utility-meter-evidence/submissions`), tagged `unverified_submission` + `awaiting_verification` and excluded from verified rules.
- Privileged moderation (`approved`, `needs_correction`, `rejected`, `retired`) requires backend-verified `admin` or `reviewer` role (`api/_lib/handlers/utility-meter-evidence.js` and `src/services/accessControl.js`) and a neutral reason.
- Every state transition appends a hash-chained audit entry (`GET /api/utility-meter-evidence/audit`).
- `rejected` or `needs_correction` items can be appealed (`POST /api/utility-meter-evidence/appeals`), returning them to `awaiting_verification`.

## 4. Product Limitations & Residual Risks
- **No Direct Utility Portal Integration:** Civic Help Setu does NOT submit meter readings, bill revision forms, CGRF petitions, or Ombudsman complaints to DISCOMs, Water Boards, or NCH 1915, and never claims an official filing occurred.
- **No Outcome Guarantees:** Comparison formulas (`totalActualDelta`, `totalBilledUnits`, consecutive provisional cycle count) are transparent advisory checks and do not guarantee bill adjustment or refund.
- **Privacy & Residual File Risks:**
  - Browser-side validation (`attachmentSafeUploadService.js`) enforces magic bytes, blocks disguised executables/encrypted/active-script PDFs, and strips EXIF/XMP/IPTC/comments and PDF `/Info` fields.
  - **Residual Risk:** Automated sanitization cannot detect or blur sensitive consumer/account numbers printed inside photograph pixels or unparsed PDF XMP streams. Users must mask account details prior to selecting files and confirm the pre-upload disclosure.
- **Unofficial UI Translations:** `hi`, `bn`, and `ta` UI labels display `UntranslatedBadge` and an unofficial-translation notice; authoritative statutory/regulator excerpts stay in English.

## 5. Safe Migration & Rollback Plan
- **Client Storage (`chs_utility_meter_evidence_v1`):**
  - `migrateUtilityMeterState()` upgrades legacy `v0` payloads into account-isolated `v1` envelopes while retaining `_rollbackSnapshot`.
  - `rollbackUtilityMeterState()` restores the exact pre-migration `v0` snapshot.
- **Backend Store (`api/_lib/utilityMeterEvidenceStore.js`):**
  - Uses additive Firestore collections (`utilityMeterSources`, `utilityMeterSubmissions`, `utilityMeterDrafts`, `utilityMeterAudit`) without altering existing collections.
  - Rollback removes the `"utility-meter-evidence"` registration in `api/[...path].js` while leaving existing data untouched.
  - Deployed environments (`NODE_ENV=production` or `VERCEL_ENV=production|preview`) fail closed (`503`) if `UTILITY_METER_ACTOR_SALT` or Firestore credentials are missing.

## 6. Acceptance Metrics
| Dimension | Target | Verification Method |
| --- | --- | --- |
| Accuracy & Provenance | 100% of verified rules linked to official sources with issue/check dates, binding nature & uncertainty flags | `utilityMeterEvidenceService.test.js` |
| Security & Privacy | 0 PII/full-account leaks; 100% backend role enforcement (403 for citizens on review/audit); cross-account isolation | `utility-meter-evidence-api.test.js`, `utilityMeterEvidenceStorage.test.js`, `eslint:security` |
| Accessibility | Semantic landmarks, skip link, keyboard arrow-key tablist, visible focus rings, `aria-live` announcements, zero overflow across 360px/768px/1280px | `UtilityMeterEvidenceWorkspace.test.jsx`, CSS responsive media queries |
| Performance & Low-Bandwidth | Lazy-loaded route chunk, zero external heavy assets, Low-Bandwidth toggle | `npm run build` |

## 7. Manual QA Checklist for Maintainers
1. **Guest Comparison & Registration-Free Export:** Open `/utility-meter-evidence` signed out, log 2+ readings (including consecutive estimated bills), verify transparent formula output, click `Export Checklist (.md)` and `Export Evidence Index (.json)`, and confirm source URLs and `Last Checked` dates are included.
2. **Privacy Guardrail:** Enter a 12-digit Aadhaar or 12-digit account number into Masked Consumer Ref; confirm an immediate validation error blocks saving.
3. **Pre-Upload Disclosure & File Rejection:** In Tab 2, try selecting a file before checking the disclosure box (expect rejection); check disclosure, upload an executable or encrypted PDF (expect rejection with fix guidance), then upload a clean image (expect stripped metadata summary).
4. **Summary Review Gate:** In Tab 4, generate summary and click `Copy Reviewed Summary` before checking the review box (expect block message); check the review box and confirm copy succeeds.
5. **Cross-Account Isolation & Moderation:** Save a draft as Citizen A; sign in as Citizen B and confirm Citizen A's draft is invisible; sign in as Admin and confirm the moderation queue and audit trail function.
6. **Responsive & Offline Check:** Toggle offline mode at `360px`, `768px`, and `1280px` viewports and verify the offline banner shows, comparisons/exports work, and no horizontal overflow occurs.
