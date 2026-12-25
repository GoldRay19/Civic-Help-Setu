# Urban Flooding & Stormwater Drainage Incident Accountability Network (#4306)

## 1. Repository Audit & Overlapping Functionality

Before implementation, existing flood, drainage, and accountability assets in Civic Help Setu were audited:

| Existing asset | Route / Path | Scope | Overlap with #4306 |
| --- | --- | --- | --- |
| UP Flood Response Board | `/flood-board`, `/up-floods`, `/waterlogging` (`src/pages/UpFloodResponseBoard.jsx`, `api/_lib/handlers/flood-incident-reports.js`) | UP-only community incident board with decay timer, offline queue, and zero-PII guard | Reused as a cross-linked companion tool; #4306 adds multi-state authoritative provenance, work order tracking, maintainer review, and source-preserving checklists |
| Flood Depth Reporting Workspace | `/flood-depth-reports`, `/services/flood-depth-reports` (`src/pages/FloodDepthReportingWorkspace.jsx`) | Depth observation estimation & duty officer review | Cross-linked; left unmodified |
| Stormwater Drain Blockage Guide | `/municipal-stormwater-reporting` (`src/pages/MunicipalStormwaterGuidePage.jsx`) | Static safety checklist & plain-text draft template | Cross-linked; left unmodified |
| Municipal Drain Desilting Schedule | `/municipal-desilting-schedule` (`src/pages/MunicipalDesiltingSchedulePage.jsx`) | Pre-monsoon schedule checklist | Cross-linked; left unmodified |
| Ward Drain Desilting Service | `src/services/issue1083WardDrainDesiltingTrackerService.js` | PII redaction and governance metadata helpers | Reference pattern; left unmodified |
| Drainage Flood Incident Register | `src/data/international-support/issue-5211-drainage-flood-incident-register.js` | Static register under Utilities & Resilience | Left unmodified |

## 2. End-to-End User Journey, Roles & Boundaries

- **Roles:**
  - **Resident / Visitor (no account required):** Searches official multi-state sources, inspects freshness/completeness/conflict flags, prepares a private local incident draft (waterlogging, blocked drain, rainfall context, ward/agency, work order reference), attaches private evidence validated locally, reviews/edits a neutral summary, copies/downloads/prints source-preserving checklists, and files zero-PII correction requests.
  - **Maintainer (`publicMetadata.role === 'admin'` via verified Clerk JWT):** Reviews pending correction requests, approves/flags-for-correction/retires/reopens source records within their assigned jurisdiction scope, and inspects the append-only audit trail.
- **Entry Points:**
  - Primary route: `/stormwater-accountability` (alias: `/urban-flood-accountability`)
  - Navbar link: **Stormwater Accountability**
  - API mount: `/api/stormwater-accountability`
- **Outputs:**
  - Searchable/filterable catalog with transparent match explanations
  - Editable neutral summary labeled **"DRAFT — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY"**
  - Source-preserving downloadable `.txt` and print-friendly checklists
  - Rate-limited correction receipt code (`SW-COR-XXXX-XXXX`)
- **Explicit Boundaries:**
  - Does **not** submit complaints to government portals.
  - Does **not** stream live IMD alerts or municipal work-order APIs.
  - Does **not** auto-assign ward officers, helplines, SLAs, or fees.

## 3. Authority Mapping & Source Freshness Policy

| Tier | Typical Authority | Freshness Limit | Volatility Rationale |
| --- | --- | --- | --- |
| `live_rainfall_alert` | IMD (`mausam.imd.gov.in`) | **1 day** | Weather warnings change hourly |
| `work_order_status` | Road / Rail / Utility / Municipal Wing | **7 days** | Operational clearance status changes quickly |
| `desilting_schedule` | Municipal SWD Wing | **30 days** | Seasonal pre-monsoon schedules revise periodically |
| `municipal_grievance` | BMC, MCD, GCC, BBMP, DDMA, CPGRAMS | **90 days** | Portal links and charters evolve quarterly |
| `statutory_guideline` | NDMA, MoHUA (CPHEEO), MHA, RTI Online | **180 days** | National policy frameworks change less frequently |

Records exceeding their tier's limit are automatically marked `isStale: true`, downgraded to `effectiveVerificationStatus: 'unverified'`, and blocked from displaying as current verified facts (`canDisplayAsCurrentVerified: false`).

## 4. Privacy, Security & Metadata Limitations

- **Zero-PII screening:** Blocks/flags Aadhaar-like 12-digit numbers, PAN, Indian phone numbers, emails, password/OTP/PIN literals, bank IFSC codes, exact house/flat/door numbers, and vehicle plates.
- **Private-by-default evidence:** Files are validated by extension, MIME type, size limit (5 MB, max 8 files), magic-byte signatures, and PNG IHDR dimensions (max 6000×6000 px). Nothing is uploaded to Civic Help Setu servers.
- **Metadata stripping & remaining exposure:** Raster images (JPEG/PNG/WebP) are redrawn onto a clean canvas to strip EXIF/GPS/camera metadata where the browser supports `createImageBitmap` and canvas re-encoding. **PDF metadata, faces, vehicle plates, house numbers, and text printed in documents are NOT automatically removed.** Users are explicitly warned before export/sharing.
- **Cross-user isolation:** Local drafts use `localStorage` scoped by authenticated user ID (or `:guest`). Firestore rules deny all direct client access to `stormwaterSourceReviews`, `stormwaterCorrectionReports`, and `stormwaterReviewAudit`.
- **Server-side authorization:** Maintainer endpoints verify Clerk JWT + `publicMetadata.role === 'admin'` via `defaultVerifyApprovalActor` and enforce jurisdiction scoping and optimistic concurrency (`revision`). Roles are never inferred from email or display name.
- **Abuse controls:** Correction endpoint applies per-IP fixed-window rate limiting (`10 req / min`) and single-flight deduplication.

## 5. Update Ownership, Moderation & Rollback

- **Provenance & update ownership:** Catalog updates occur via versioned PRs to `src/data/stormwaterSourceCatalog.js` or server-side maintainer reviews persisted in `stormwaterSourceReviews` with append-only entries in `stormwaterReviewAudit`.
- **Moderation policy:** Correction requests remain `pending_review` until an authorized maintainer verifies the cited HTTPS official source. Conflicting jurisdictions remain labeled `conflicting` rather than silently resolved.
- **Migration & rollback:**
  - No existing Firestore collections or schemas are modified.
  - Rollback consists of reverting the feature PR and removing the 3 new `stormwater*` deny-all blocks from `firebase/firestore.rules`, route entries in `src/App.jsx`, link in `src/components/Navbar.jsx`, and handler registration in `api/[...path].js`.

## 6. Quality & Verification Metrics

- **Correctness:** Unit tests cover validation, edge fixtures (missing fields, conflicts, stale sources, invalid/future dates, unsafe URLs, duplicate IDs, unavailable authorities), authority mapping, PII scanning, and revision conflicts.
- **Privacy:** Scoped draft storage, zero-PII correction rejection, magic-byte validation, and metadata exposure disclosures tested directly.
- **Accessibility:** Semantic headings, `tablist`/`tab`/`tabpanel` with arrow/Home/End keyboard navigation, `aria-live="polite"` announcements, visible `:focus-visible` outlines, 44px minimum touch targets, and light/dark theme contrast.
- **Performance:** Lazy-loaded route, zero external runtime dependencies added, low-bandwidth mode hides secondary explanatory/maintainer blocks.
- **Maintainability:** Reuses existing `safeContent.js`, `abuseGuard.js`, `agent-approval-inbox.js`, and CSS design tokens.

## 7. Manual Verification Steps for Maintainers

1. Visit `/stormwater-accountability` and verify loading → ready/partial/network-error banner renders cleanly without console errors.
2. Search `SW-DL-MCD-008` and confirm the conflict notice and match explanation appear; click **Reset filters** to restore the full list.
3. Navigate tabs with keyboard (`Tab`, `ArrowRight`, `ArrowLeft`, `Home`, `End`) and confirm focus ring and active panel update.
4. On **Incident & Evidence**, enter a phone number and confirm the PII alert appears; attach a renamed `.txt` → `.png` file and confirm magic-byte rejection.
5. On **Summary & Checklist**, verify **Copy** is blocked until the review checkbox is checked; verify copied/downloaded text includes `NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY` and attached source URLs.
6. On **Maintainer Review**, confirm unauthenticated/citizen accounts see the server-enforced access notice and API returns HTTP 401/403.
7. Confirm existing `/flood-board`, `/flood-depth-reports`, `/municipal-stormwater-reporting`, and `/municipal-desilting-schedule` remain intact.
