# Public Consumer Product Safety Incident Evidence and Regulator Routing Workspace (#4902)

## 1. Existing Codebase Audit & Scope Confirmation
Before designing this workspace, the repository was audited for related consumer and upload capabilities:
- `src/features/ecommerceReturns/` (`ReturnGuide.jsx`, `complaint.js`) addresses consumer e-commerce return/refund rules and does not classify household safety hazards, route across BIS/FSSAI/CDSCO/PESO/CIBRC/CCPA, preserve dated incident chronologies, or enforce authority-sourced safe-handling constraints.
- `src/services/attachmentSafeUploadService.js` provides browser-side magic-byte validation, EXIF/GPS/XMP/IPTC stripping, PDF active-content blocking, PDF `/Info` clearing, and SHA-256 deduplication; it is reused directly.
- `src/utils/dataMinimization.js`, `src/utils/safeContent.js`, `src/utils/printHtml.js`, and `src/services/accessControl.js` provide shared PII minimization, URL/text sanitization, safe DOM printing, and RBAC permission checks; they are reused directly.

**Conclusion:** No existing workspace in `main` handles consumer household product-safety evidence preparation, multi-regulator routing, authority-sourced safe-handling gates, private incident chronology with redacted export, and strict separation of official recalls, consumer complaints, and user-submitted incident reports.

## 2. Core Functional Guarantees (Issue #4902)
1. **Product Category & Issue-to-Regulator Routing:** Maps household product categories (electrical appliances/batteries, pressure cookers/LPG gear, packaged food/infant nutrition, medicines/home medical devices/cosmetics, children's toys/helmets, household cleaners/pesticides, and general/e-commerce household goods) combined with observed issue types and jurisdiction to primary sector regulators (BIS, FSSAI, CDSCO/IPC, PESO, CIBRC, Legal Metrology), cross-cutting consumer authorities (CCPA, NCH 1915, e-Daakhil / e-Jagriti), and manufacturer grievance channels.
2. **Structured Evidence Checklists:** Guides citizens to collect non-sensitive preparation details for **model/SKU/certification mark**, **batch/lot/serial/mfg-expiry dates**, **purchase proof/seller trace**, **incident date/time/context**, and **observed defect & sanitized photo/sample preservation**.
3. **Authority-Sourced Safe-Handling Gate:** Safe-handling guidance is displayed **only** when backed by an `approved` official source record carrying a verified authority, HTTPS official URL, and publication/verification date. Unverified, missing, conflicting, or retired guidance is withheld with an explicit notice; immediate emergencies direct users to `112` / licensed emergency services.
4. **Private Chronology & Redacted Export:** Citizens can build and reorder a dated private chronology saved only under consent-gated, account-isolated storage (`chs_product_safety_v1`) or authenticated user-isolated drafts (`actorRef`). Exports (`.md`, `.json`, print, clipboard) pass through `buildRedactedProductSafetyExport`, stripping residual phone numbers, emails, Aadhaar, PAN, IFSC, long card/account/order numbers, street numbers, and secrets while summarizing redactions before an explicit review confirmation gate.
5. **Strict 3-Way Record Separation:**
   - **Official Recall Notices (`official_recall_notice`)**: Dated notices from regulators or cross-checked manufacturer bulletins. Recall matching evaluates **only** official recall records and never certifies a product safe when zero matches are returned.
   - **Consumer Complaint Channels (`consumer_complaint_channel`)**: Statutory/consumer redressal paths (NCH 1915, e-Daakhil, manufacturer grievance officer) for refunds, replacements, and product liability claims.
   - **Individual Incident Reports (`user_incident_report`)**: Unverified user-submitted observations (`unverified_submission`), kept visually and structurally isolated from official recall matches.
6. **Non-Diagnostic & Explicit-Submission Safeguards:** The workspace never diagnoses injuries, provides clinical/legal verdicts, or declares a product unsafe from user reports alone. No regulator report, public observation, or source flag is submitted automatically without explicit user confirmation and action; external filing happens solely when the user submits on an official portal.

## 3. Source & Jurisdiction Review Lifecycle
Every source and official recall entry tracks `authority`, `authorityLevel` (`central`, `state`, `district`, `municipal`, `manufacturer_bulletin`), `jurisdiction`, `productCategory`, `sourceType`, `url`, `publicationDate`, `lastVerifiedAt`, `reviewIntervalDays` (`30` / `90` / `180`), `bindingNature`, `reviewStatus` (`awaiting_verification`, `approved`, `needs_correction`, `rejected`, `retired`), `hasConflict`, and `missingFields`.
- Public users can flag stale/conflicting sources (`POST /api/product-safety/submissions`) or submit sanitized non-PII incident observations (`POST /api/product-safety/incidents`), both entering `awaiting_verification`.
- Verified reviewers/admins (`PERMISSIONS['productSafety.review']` / `'productSafety.audit'`, verified via Clerk `publicMetadata`) inspect the moderation queue, cannot approve unresolved conflicts or incomplete records (`409`), append hash-chained audit records (`prevHash` -> `entryHash`), and handle citizen appeals (`POST /api/product-safety/appeals`).

## 4. Schema Migration, Privacy & Rollback Plan
- **Client Schema (`chs-product-safety/v1`):** `migrateProductSafetyState` upgrades `v0` snapshots safely; `rollbackProductSafetyState` restores `v0` shape without discarding chronology entries or checklist selections. Raw file bytes are never persisted in `localStorage`.
- **Server Store (`api/_lib/productSafetyStore.js`):** Collections `productSafetySources`, `productSafetyRecalls`, `productSafetyIncidents`, `productSafetySubmissions`, `productSafetyDrafts`, `productSafetyAudit`. Fails closed (`503 storage_unavailable`) in deployed environments if Firestore Admin SDK is unavailable. Rollback can remove route registration in `api/[...path].js` without mutating persisted documents.

## 5. Manual Verification Checklist
1. Select `electrical_appliances` + `thermal_electrical_hazard` -> verify BIS + CCPA + NCH 1915 routing and BIS authority-sourced safe-handling card.
2. Select a category/issue with an unverified or unavailable safe-handling source -> verify safe-handling guidance is withheld rather than invented.
3. Add chronology entries containing a phone number or Aadhaar -> verify real-time PII alert blocks storage; generate redacted export and confirm phone/email/order digits are masked and export buttons remain disabled until the review checkbox is confirmed.
4. Search recalls and inspect Tab 3 -> confirm Official Recall Notices, Consumer Complaint Channels, and Unverified User Incident Reports appear in distinct sections and official recall matching ignores user incident reports.
5. Verify no report or incident is submitted on input/routing changes alone, and check admin-only `401`/`403` enforcement on moderation/audit endpoints.
