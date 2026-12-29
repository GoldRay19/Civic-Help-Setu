# Local Market Fire Safety Inspection and Corrective Action Transparency Tracker (#4335)

## 1. Repository Reconnaissance, Overlap & Reuse

Before implementing `#4335`, existing Civic Help Setu fire-safety and market modules were inspected to avoid duplicating logic and to reuse shared security, privacy, and governance primitives:

| Existing Module / Route | Current Scope | Why It Does Not Already Cover #4335 |
|-------------------------|---------------|---------------------------------------|
| `src/pages/FireSafetyGuidePage.jsx` (`/services/fire-noc-guide`, `#719`) | Building-owner/business Fire NOC preparation (Provisional, Final, Renewal) under NBC 2016 Part 4. | Focuses on owner Fire NOC filing checklists rather than public local-market inspection disclosures, blocked exits, unsafe wiring, extinguisher access, or corrective-action tracking. Preserved untouched. |
| `src/pages/FireSafetyRenewalWorkspace.jsx` (`/fire-safety-certificate-renewal-guide`) & `src/pages/FireNocRenewalGuide.jsx` (`/fire-noc-renewal`, `#4781`) | Single-establishment renewal preparation checklists. | Lacks multi-tier market authority mapping, disclosure search/freshness gates, evidence metadata stripping, and maintainer audit APIs. Preserved untouched. |
| `src/features/fireNocTransparencyExplorer/*` (`/learn/public-building-fire-noc-explorer`, `#5495`) | Educational `/learn` explorer of synthetic building Fire NOC stages (`verified: false`). | No backend API, no maintainer review/audit trail, no local file validation/EXIF stripping, and no local-market electrical/exit/extinguisher hazard workflow. Preserved untouched. |
| `src/pages/MarketAuctionTransparencyPage.jsx` (`/market-auction-transparency`, `#4342`) & `src/features/districtMarketInfrastructurePortal/*` | Mandi arrivals, auctions, weighbridge, and trader licences. | Agricultural commerce and mandi yard amenities only, not fire/electrical life-safety inspections or NBC/CEIG compliance disclosures. Preserved untouched. |

### Reused Shared Civic Help Setu Building Blocks
- `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`)
- `src/services/piiLeakageGuardService.js` (`inspectStringForPII`)
- `src/services/sensitiveStorageGuardService.js` (`STORAGE_INVENTORY_ALLOWLIST`, `inspectStorageWrite`)
- `src/utils/imageMetadataStripper.js` (`stripJpegMetadataBytes`, `stripPngMetadataBytes`)
- `src/services/accessControl.js` (`PERMISSIONS`, `requirePermission`)
- `src/context/AuthContext.jsx` (`useOptionalAuth`) & `src/context/LanguageContext.jsx` (`LanguageContext`, `getServiceFallbackStatus`)
- `api/_lib/abuseGuard.js` (`createRateLimiter`, `createSingleFlight`, `clientKey`), `api/_lib/handlers/agent-approval-inbox.js` (`defaultVerifyApprovalActor`), `api/_lib/firebaseAdmin.js` (`getFirestoreAdmin`)

---

## 2. Target Users, Permissions, Primary Journey, Edge Cases & Non-Goals

- **Target Users:** Shopkeepers/market vendors, Market Traders' Associations (MTAs), market shoppers/workers observing hazards, municipal/mandi custodians tracking corrective work, and Civic Help Setu maintainers (`admin`).
- **Permissions:**
  - `guest` / `citizen`: Search/filter verified disclosures, view 5-tier authority mappings, create consent-gated private drafts (`guest` vs `user:<id>` isolation), validate/strip local evidence files, build/edit/print/export timelines & checklists, and submit rate-limited zero-PII corrections/appeals.
  - `admin` (verified server-side via Clerk JWT `publicMetadata.role === 'admin'`, optionally scoped by `jurisdiction`): Read review queue & append-only audit log (`GET /reviews`, `GET /audit`), approve/correct/flag/retire/reopen source records with optimistic concurrency (`POST /review`), and resolve/dismiss/escalate correction/appeal receipts (`POST /correction-decision`).
- **Primary Journey:**
  1. Check urgent emergency banner (`112` / `101` if active danger).
  2. Enter structured non-personal observations for **blocked exits**, **unsafe wiring**, **extinguisher access**, and **corrective-action follow-up**, and inspect the **5-tier authority & workflow-stage matrix**.
  3. Search and filter verified statutory requirements, official guidance, and disclosure portals (`2. Inspection Disclosures & Appeals`), observing stale warnings, conflicting boundary flags, and unavailable local registers.
  4. Prepare local evidence attachments (magic-byte verified, raster EXIF/GPS/XMP stripped), interactive checklists, and corrective-action timelines (`3. Private Evidence & Checklist`).
  5. Edit and confirm the redacted summary with dated official references (`4. Editable Summary & Export`) before downloading, copying, or opening external official portals (`Leaves Civic Help Setu`).
- **Edge Cases Handled:** Conflicting municipal trade-licence vs fire-NOC portals, stale records exceeding freshness thresholds, missing/unpublished district electrical or market registers (`unavailable` without guessing), unverified community observations prevented from masquerading as official findings, direct closure (`observed_unverified -> rectification_recorded`) blocked without documented inspection reference, and offline/5xx graceful fallback.
- **Non-Goals:** Never submits complaints or Fire NOC applications to government portals, never certifies a market building safe or unsafe, never performs fire-engineering or electrical load calculations, and never uploads raw user files or personal identifiers to servers.

---

## 3. Data Provenance, Freshness Policy, Ownership & Limitations

- **Source Metadata:** Every catalog record stores stable `id` (`MFS-<ST>-<CODE>-<NNN>`), `schemaVersion`, `recordVersion`, `recordTier` (`statutory_requirement`, `official_guidance`, `inspection_disclosure`), `authorityLevel` (`central`, `state`, `district`, `municipal`, `institutional`), `workflowStages`, `hazardScopes`, `jurisdiction`, `source.url` (strictly HTTPS or `null`), `source.publicationDate` (`null` when unstated), `source.lastVerifiedDate`, `verificationStatus`, and `availabilityState`.
- **Freshness Thresholds (`FRESHNESS_MAX_AGE_DAYS`):**
  - `inspection_disclosure`: 30 days
  - `grievance_channel`: 30 days
  - `corrective_order`: 60 days
  - `municipal_market_circular`: 90 days
  - `statutory_framework`: 180 days
  - Records exceeding their threshold, future-dated, missing dates, or flagged `unverified`/`unavailable`/`retired` force `canPresentAsCurrentVerified = false` and trigger visible stale banners.
- **Maintainer Ownership & Moderation:** All public correction/appeal submissions enter `marketFireSafetyCorrections` as `pending_review` and never mutate public source records until reviewed by a verified maintainer via `POST /api/market-fire-safety/review` with `expectedRevision` locking and append-only field diffs in `marketFireSafetyAudit`.
- **Known Limitations:**
  - District Electrical Inspectorate (CEIG) registers and Market Traders' Association office-bearer contacts are not published centrally and remain explicitly `unavailable`.
  - Browser-side PDF metadata stripping cannot reliably scrub all XMP/embedded properties without server-side re-rendering; the UI warns users to redact PDFs manually before external sharing.
  - Raster pixel contents (shop signboards, faces, vehicle plates) are not automatically blurred; only container metadata (EXIF/GPS/XMP/ICC/comments) is stripped.

---

## 4. Schema Migration & Rollback Plan

- **Draft Migrations (`src/services/marketFireSafetyMigrations.js`):**
  - `migrateMarketFireDraftToV110(draft)` upgrades `1.0.0` drafts to `1.1.0`, adding `observationOrigin`, `userReviewConfirmed`, and `workflowStageFocus` while keeping all `form`, `checkedIds`, `timelineEntries`, and `evidenceItems` intact.
  - `rollbackMarketFireDraftToV100(draft)` strips `1.1.0`-only metadata fields and restores `schemaVersion: '1.0.0'` without discarding checklists or timelines.
- **Firestore Collections (`firebase/firestore.rules`):** `marketFireSafetyReviews`, `marketFireSafetyCorrections`, and `marketFireSafetyAudit` deny all direct client reads/writes (`allow read, write: if false;`), remaining strictly server-API-only. Rollback of rule/schema changes is a clean `git revert` with backward-compatible overlay reads.

---

## 5. Measurable Quality, Privacy, Reliability & Performance Criteria

| Pillar | Measurable Criterion | Verification |
|--------|----------------------|--------------|
| Data Correctness | Rejects invalid calendar dates, future verification dates, non-HTTPS URLs, duplicate IDs, and `nextRecordId` cycles; idempotent upsert preserves unchanged versions; deterministic search ranking with `id` tie-breaking. | `src/services/marketFireSafetyEngine.test.js` |
| Privacy & Security | Zero PII (Aadhaar, PAN, mobile, email, OTP/passwords) in drafts, public aggregates (`containsPersonalIdentifiers === false`), and `/corrections`; magic-byte + PNG IHDR validation; JPEG/PNG metadata stripping; per-user `localStorage` isolation; server Clerk RBAC (`401`/`403`/`409`/`429`). | `marketFireSafetyEvidenceService.test.js`, `tests/market-fire-safety-api.test.js` |
| Accessibility | Single `<h1>`, paired `<label htmlFor>` on all controls, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"`, `role="alert"` recovery, responsive layout without horizontal overflow. | `src/features/marketFireSafety/MarketFireSafetyTracker.test.jsx` |
| Reliability & Performance | Lazy-loaded page route; explicit `loading`, `empty`, `partial_offline`, and `error` recovery states; low-bandwidth mode toggle; zero regression on existing fire/market routes and `en`/`hi`/`bn`/`ta` locales. | `tests/market-fire-safety-regression.test.jsx`, `npm run build` |

---

## 6. Manual QA Scenarios & Expected Results

1. **Blocked Exit & Unlisted State Check:** Select `Other / Unlisted State or UT` and `Blocked, locked, or encroached exits`.
   - *Expected:* Urgent `112 / 101` banner visible; unlisted-state warning displayed; 5-tier matrix separates Central/State/District/Municipal/Institutional without inventing URLs.
2. **Stale & Conflicting Source Inspection:** Open `2. Inspection Disclosures & Appeals`, filter by `Stale Records Only` (`MFS-IN-STAL-017`) and `Conflicting` (`MFS-MH-BMCE-008`).
   - *Expected:* Stale banner and conflicting-authority warning appear; stale source is excluded from verified citations in Tab 4 (`Editable Summary & Export`).
3. **Unsafe File Upload & PII Guard:** In Tab 3, upload an `.exe` or `.svg` file and attempt to save a draft containing a 12-digit Aadhaar or phone number.
   - *Expected:* File upload fails with `role="alert"` message; draft save is blocked with sensitive-pattern explanation.
4. **Corrective Timeline Guard & Editable Summary Confirmation:** Attempt to add `rectification_recorded` directly without checking `Official inspection / notice reference number documented`. In Tab 4, edit the summary text before checking confirmation.
   - *Expected:* Timeline blocks premature closure; `Download Summary` and `Copy Reviewed Summary` stay disabled until confirmation checkbox is checked.
5. **Public Appeal & Maintainer Review Concurrency:** Submit a zero-PII appeal in Tab 2; sign in as `admin`, apply a review decision, and replay a stale `expectedRevision`.
   - *Expected:* Public submission returns `MFS-COR-...` receipt (`pending_review`); maintainer action succeeds and appends audit entry; stale revision returns `409`.
