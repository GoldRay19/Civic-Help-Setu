# Public Distribution System (PDS) ePoS Transaction Failure and Ration Denial Case Builder (#4307)

## 1. Repository Reconnaissance & Existing Overlap

Before implementing #4307, existing PDS/NFSA routes, components, services, and data contracts were audited and preserved untouched to avoid regressions and merge conflicts:

| Area | Existing Asset | Reuse / Boundary Decision |
|------|----------------|---------------------------|
| NFSA entitlement & Section 15/16 drafter | `src/pages/NfsaRationWorkspace.jsx` (`/nfsa-ration-workspace`), `src/services/nfsaRationService.js`, `src/services/nfsaRationStorage.js` | Focuses on PHH/AAY quota calculation and Section 8 FSA draft petitions. Does **not** provide a multi-state versioned source catalog, configurable freshness gating, EXIF-stripped local evidence inventory, public zero-PII correction queue, or server-side Clerk RBAC maintainer review. Kept untouched. |
| ONORC portability guide | `src/pages/RationPortabilityTroubleshooter.jsx` (`/ration-portability-troubleshooter`), `src/pages/OneNationOneRationCardPortabilityWorkspace.jsx` | Simple checklist walkthroughs for portability troubleshooting. Kept untouched. |
| Fair Price Shop board & contract | `src/data/pdsContract.js`, `src/data/pdsShops.js`, `api/_lib/handlers/pds-review.js`, `api/_lib/handlers/pds-observations.js` | Shop directory/monitoring with `pdsMonitorReviews`. Kept untouched. |
| Ration denial evidence helper | `src/services/rationDenialEvidenceService.js` | Lightweight issue #3583 helper. Kept untouched. |
| Inspection disclosure viewer | `src/pages/PdsInspectionDisclosureViewer.jsx` (`/pds-inspection-disclosure`) | Checklist viewer for shop inspections. Kept untouched. |
| Auth & role model | `src/context/AuthContext.jsx`, `src/services/roleService.js`, `api/_lib/handlers/agent-approval-inbox.js` (`defaultVerifyApprovalActor`) | Reused directly. Roles come strictly from Clerk `publicMetadata.role`, never email or display name. |
| Security & safety | `src/utils/safeContent.js` (`sanitizePlainText`, `safeHttpUrl`), `api/_lib/abuseGuard.js` (`createRateLimiter`, `createSingleFlight`, `clientKey`) | Reused directly. Zero `dangerouslySetInnerHTML`, `innerHTML`, or `document.write`. |
| Localization & theme | `src/context/LanguageContext.jsx`, `src/components/common/UntranslatedBadge.jsx`, `src/components/common/StandardPageHeader.jsx` | Interface labels added to `src/locales/en.json`. Official source records stay English with `UntranslatedBadge` shown on non-English locales. |
| Firestore rules | `firebase/firestore.rules` | Added server-only (`allow read, write: if false`) rules for `pdsEposSourceReviews`, `pdsEposCorrectionReports`, and `pdsEposReviewAudit`. Private drafts stay strictly browser-local / owner-only. |

## 2. End-to-End User Journey, Roles & Boundaries

- **Entry points:**
  - Navigation drawer: `PDS ePoS & Ration Denial` (`/pds-epos-case-builder`)
  - Route alias: `/ration-denial-case-builder`
  - API base: `/api/pds-epos-case-builder`
- **Roles:**
  1. **Guest / Anonymous Citizen:** Builds case timelines and observations, maps official authorities across central/state/district/municipal/institutional tiers, searches verified/stale/conflicting sources, validates/strips receipt image metadata locally, saves/clears browser drafts (no account required), exports reviewed checklists/summaries, and queues zero-PII record correction requests.
  2. **Signed-in Citizen:** Same capabilities with local draft storage scoped to `user.id` so shared browser profiles cannot read each other's drafts.
  3. **Maintainer (`admin` in Clerk `publicMetadata.role`):** Accesses `/api/pds-epos-case-builder/reviews`, `/audit`, and `POST /review` (server-side verified JWT + optional jurisdiction scope) to approve, mark `conflicting` (`correct`), retire, or reopen records with mandatory reasons and optimistic concurrency checks (`409`).
- **Outputs:**
  - Neutral **reported observation** summary (distinguished clearly from verified findings).
  - Step-by-step authority route map with explicit external-link markers `(leaves Civic Help Setu)`.
  - Separated **Official requirement**, **Explanatory tip**, and **Maintainer note** cards.
  - Editable plain-text summary + TXT/JSON/Print export preserving source context — strictly gated behind user review checkbox.
- **Boundaries:**
  - Never asks for passwords, OTPs, PINs, payment credentials, Aadhaar, full ration card numbers, phone numbers, names, faces, or residential addresses.
  - Never claims a grievance, appeal, or RTI was submitted to any government authority.
  - Never presents machine-translated legal or procedural text as authoritative.

## 3. Authority Mapping

| Workflow Step | Authority Level | Authoritative Reference |
|---------------|-----------------|-------------------------|
| Counter interaction & fallback/receipt documentation | Institutional (FPS Licensee) | `PDS-IN-FPS-014` (`nfsa.gov.in`) |
| ONORC portability / ePoS aggregate stats | Central | IM-PDS (`https://www.impds.nic.in/`), Annavitran (`https://nfsa.gov.in/`) |
| State PDS portal & ePoS transaction lookup | State / UT | Delhi (`nfs.delhi.gov.in`, `epos.delhi.gov.in`), UP (`fcs.up.gov.in`), Maharashtra (`mahafood.gov.in`, `mahaepos.gov.in`), Karnataka (`ahara.karnataka.gov.in`), Bihar (`epos.bihar.gov.in`), Tamil Nadu (`www.tnpds.gov.in`); fallback to NFSA directory (`nfsa.gov.in/portal/online_grievance_portal.aspx`) for unlisted states |
| Helpline reference (14445 / 1967 / state 1800) | Central / State | `PDS-IN-HELP-007` (explicitly marked `conflicting` for operator-dependent `1967`) |
| Local anonymized pattern oversight | Municipal / Local | Ward / Village Vigilance Committee (`PDS-IN-VIG-013`, `missing` local roster) |
| Statutory grievance redressal | District | DGRO — NFSA Section 15 (`PDS-IN-DGRO-011`, `missing` per-district addresses) |
| Appeal against DGRO order / inaction | District / State | State Food Commission — NFSA Section 16 (`PDS-IN-SFC-012`, `partial`) |
| Inter-state systemic escalation | Central | CPGRAMS (`https://pgportal.gov.in/`) |
| Official record requests | Central / State | RTI Online (`https://www.rtionline.gov.in/` — central authorities only; state PIOs for local FPS logs) |
| Scope exclusion notice | Central | National Consumer Helpline (`https://consumerhelpline.gov.in/` — `unsupported` for statutory NFSA ration denials) |

## 4. Provenance, Freshness Intervals & Moderation Policy

- **Versioned schema:** Every record carries `id` (`PDS-<AREA>-<BODY>-<NNN>`), `schemaVersion` (`1.0.0`), `recordVersion`, `authorityLevel`, `category`, `jurisdiction`, `source` (`title`, `issuingAuthority`, `jurisdiction`, `url`, `publicationDate`, `lastVerifiedDate`), `verificationStatus`, `freshnessTier`, `officialRequirement`, `explanatoryTip`, `maintainerNote`, and `limitationNotice`.
- **Freshness tiers (`src/constants/pdsEposCase.js`):**
  - `epos_portal_status`: **30 days**
  - `state_grievance_portal`: **60 days**
  - `helpline_directory`: **90 days**
  - `statutory_rules`: **180 days**
- **Stale & conflict gating:** Records past their tier threshold or carrying missing/invalid/future verification dates return `isStale: true` and `canPresentAsCurrentVerified: false`, preventing them from appearing as current verified facts.
- **No-guess policy:** Uninspected gazette publication dates are stored as `null` rather than guessed.
- **Duplicate prevention:** `importPdsEposSourceBatch()` rejects invalid entries and duplicate stable IDs without overwriting existing records.
- **Moderation & audit policy:** Public corrections (`POST /corrections`) are rate-limited, single-flight deduplicated, zero-PII validated, and queued as `pending_review`. Only server-verified `admin` maintainers within jurisdiction scope can transition record status, with mandatory 5–400 character reasons, optimistic revision locking (`409`), timestamps, reviewer attribution, and append-only audit logs.
- **Update ownership:** Civic Help Setu food-security maintainers review `epos_portal_status` records monthly, state portals bi-monthly, helplines quarterly, and statutory frameworks semi-annually.

## 5. Privacy, Evidence Handling & Known Limitations

- **Local-only evidence:** Uploaded files remain inside browser memory and are validated by allow-listed extension (`.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`), MIME type, size cap (`5 MB`), magic-byte signature, and PNG dimension check (`4096×4096`).
- **EXIF stripping & remaining exposure:** Raster images are redrawn onto a clean `<canvas>` to strip EXIF/GPS/camera tags where supported. Visible pixels (faces, printed ration card numbers, Aadhaar digits, shop signage, QR codes) remain visible and must be redacted before sharing. PDF metadata cannot be stripped safely client-side (`metadataStripped: false`).
- **Storage & rate-limit limitations:**
  - `localStorage` drafts are scoped per user ID / `guest` to prevent accidental cross-user reads in the app, but anyone with OS/DevTools access to the same unlocked browser profile can inspect them; use **Clear saved draft** on shared devices.
  - Serverless rate limiting (`api/_lib/abuseGuard.js`) is per warm function instance (in-memory), not globally distributed.
  - Dedicated state portal records currently cover Bihar, Delhi, Karnataka, Maharashtra, Tamil Nadu, and Uttar Pradesh; other States/UTs explicitly fall back to the NFSA State Grievance Directory.
  - Individual district DGRO addresses and vigilance committee rosters are intentionally marked `missing` rather than fabricated.

## 6. Schema Versioning, Migration & Rollback

This change is **purely additive**. No existing schemas, Firestore collections, or localStorage keys were altered.

- **New Firestore collections (server-only via Admin SDK):**
  - `pdsEposSourceReviews/{recordId}`
  - `pdsEposCorrectionReports/{receiptCode}`
  - `pdsEposReviewAudit/{auditId}`
- **New `localStorage` namespace:**
  - `civicbridge_pds_epos_draft_v1:<userScope>` (`schemaVersion: 1`)
- **Migration path:** When bumping `PDS_EPOS_SCHEMA_VERSION` or `PDS_EPOS_DRAFT_SCHEMA_VERSION`, add a pure reader-side migrator, validate all records with `importPdsEposSourceBatch()`, and retire old IDs rather than deleting/renaming them.
- **Rollback steps:**
  1. Revert the merge commit (cleanly removes route, nav item, API mount, and new modules).
  2. Optionally remove the three deny-by-default blocks from `firebase/firestore.rules` (leaving them keeps them safely locked).
  3. Existing `/pds-shops`, `/nfsa-ration-workspace`, `/ration-portability-troubleshooter`, and `/pds-inspection-disclosure` remain unaffected.

## 7. Evaluation Metrics

| Dimension | Measure |
|-----------|---------|
| Correctness | 100% catalog schema validation; 0 duplicate IDs; stale/conflicting/missing records flagged and blocked from appearing as current verified facts |
| Privacy | Zero PII accepted on `/corrections` and `/review`; zero raw file bytes persisted to server or `localStorage`; cross-user draft isolation |
| Accessibility | Single `<h1>`, labeled controls, keyboard `tablist` (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `aria-live="polite"` status updates, visible focus outlines |
| Performance & Resilience | Lazy-loaded route chunk; usable offline / during 5xx / network failures with bundled authoritative catalog fallback |
| Maintainability | Shared pure domain engine reused by UI and API; only 5 existing shared files touched |

## 8. Manual Verification Steps for Maintainers

1. **Navigation & responsive layout:** Open `/pds-epos-case-builder` from the nav drawer at `375px`, `768px`, and `1280px` in dark and light modes. Confirm zero horizontal overflow and clear focus rings.
2. **Authority mapping & unavailable state fallback:** Select `Delhi` + `ONORC` inter-state portability and verify institutional → central → state → helpline → district → appeal → CPGRAMS steps appear. Select `Other / Unlisted State or UT` and confirm explicit fallback notice to the NFSA State Grievance Directory.
3. **Search, filters, explanations & conflicts:** Switch to Tab 2. Confirm every card separates Official requirement, Explanatory tip, and Maintainer note. Filter for `conflicting` (`PDS-IN-HELP-007`, `PDS-DL-EPOS-002`, `PDS-KA-AHARA-001`) and `unsupported` (`PDS-IN-NCH-010`). Search a nonsense term to verify empty state, then click **Reset filters**.
4. **PII warning & evidence validation:** Enter `1234 5678 9012` in ePoS error wording and verify the red PII alert appears. Upload a renamed `.txt` as `.jpg` and verify safe rejection. Upload a valid PDF and confirm `Metadata check required`.
5. **Review gate & persistence:** Switch to Tab 4 and verify Copy/TXT/JSON/Print stay disabled until the review checkbox is checked. Save draft in Tab 3, reload, confirm restoration, then click **Clear saved draft**.
6. **External links:** Confirm official links open in a new tab (`rel="noopener noreferrer"`) and state `(leaves Civic Help Setu)`.
7. **Server-enforced RBAC:** Verify guests and citizens (even with `admin` in email) see `Maintainer Review Restricted` and receive HTTP `401`/`403` on `/api/pds-epos-case-builder/reviews` and `/review`. As a Clerk `admin`, verify reason enforcement, `409` stale revision rejection, and append-only audit log entry creation.
