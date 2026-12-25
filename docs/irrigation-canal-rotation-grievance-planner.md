# Irrigation Canal Rotation Schedule and Tail-End Water Access Grievance Planner (#4343)

## 1. Existing Codebase Review & Gap Confirmation
Before implementing this capability, the existing repository was audited:
- `src/data/irrigationCanalData.js` and existing water tools (water tanker tracker, water quality registers, ward water budgeting) address drinking water delivery, municipal water planning, or practice simulations, not irrigation canal rotation schedules or water-access grievance preparation.
- `src/services/legalSourceService.js` manages generic legal sources; `src/pages/LegalSourceReviewWorkspace.jsx` manages generic legal templates.
- `src/services/attachmentSafeUploadService.js` provides client-side magic-byte checking, EXIF/XMP/IPTC stripping, PDF active-content blocking, PDF `/Info` clearing, and SHA-256 deduplication, and is reused directly.

**Conclusion:** No existing Civic Help Setu capability organizes irrigation canal registration profiles, published rotation schedules (warabandi / turn rosters), outlet roster notices and gauge logs, tail-end water access notes, multi-tier irrigation authority guidance, and jurisdiction-specific water-access grievance preparation.

## 2. Target Audiences, Permissions, Journey States & Explicit Non-Goals
- **Target Audiences:**
  1. Farmers and tail-end water users verifying published canal rotation schedules, outlet rosters, and responsible irrigation offices, or assembling a water-access grievance packet.
  2. Water Users Association (WUA) volunteers and canal committee members sharing neutral, PII-free schedule observations.
  3. Farmer collectives and rural paralegals organizing dated missed-turn evidence checklists without registering accounts or collecting sensitive IDs.
  4. Verified Civic Help Setu reviewers and administrators moderating primary irrigation department citations, conflict flags, and public record submissions.
- **Permissions:**
  - **Public visitor (no sign-in):** Browse public projected records and official sources, search/filter/sort, evaluate water-access grievance readiness, export `.md` checklists and `.json` evidence indexes without mandatory registration, and submit rate-limited PII-free public record contributions or source flags (`awaiting_verification`).
  - **Signed-in citizen:** All public capabilities plus save/delete strictly account-isolated private grievance drafts and appeal `rejected` / `needs_correction` items.
  - **Verified reviewer / admin (server-verified via Clerk `publicMetadata` + frontend `PERMISSIONS['irrigationCanal.review']` / `'irrigationCanal.audit'`):** Inspect the moderation queue, approve/correct/reject/retire sources and public records (cannot approve unresolved conflicts or incomplete sources), and inspect the hash-chained audit log.
- **Journey States:** `loading`, `ready`, `empty`, `offline`, `partial`, and `failure` (with explicit Retry), alongside workflow phases: public search -> water-access grievance preparation -> local sanitized evidence indexing -> editable summary review gate -> external official irrigation authority handoff.
- **Explicit Non-Goals:**
  - Does NOT submit grievances, RTI applications, or statutory forms to any State Irrigation Department, CWC, WUA, or municipal authority.
  - Does NOT adjudicate water entitlement, land ownership, crop compensation, or criminal liability.
  - Does NOT publish farmer names, plot numbers, phone numbers, Aadhaar, PAN, IFSC, or unverified accusations publicly.

## 3. Responsible Authorities & Review Cadence
| Level | Example Authority | Scope | Default Review Interval |
|---|---|---|---|
| **Central** | Ministry of Jal Shakti, Central Water Commission & CAD Authority (`jalshakti.gov.in`, `cwc.gov.in`) | National water policy, command area development programme norms, central grievance routing | 180 days (`low_volatility`) |
| **State** | Maharashtra WRD (`wr.maharashtra.gov.in`), Delhi Irrigation & Flood Control (`irrigation.delhi.gov.in`), Karnataka WRD (`waterresources.karnataka.gov.in`), UP Irrigation (`irrigation.up.gov.in`), Punjab Water Resources (`irrigation.punjab.gov.in`) | State irrigation acts, canal rotation and warabandi directions, state grievance portals | 90 days (`medium_volatility`) |
| **District** | District / Sub-Divisional Irrigation Officer and Circle Offices | Missed rotation turns, outlet defects, local canal distribution grievances, field inspections | 30 days (`high_volatility`) |
| **Municipal** | Municipal & Local Body Water Cell (`portal.mcgm.gov.in`, `mcdonline.nic.in`) | Urban canal corridor maintenance, culvert desilting, drain-canal coordination | 30 days (`high_volatility`) |
| **Institutional** | Canal Committee, Water Users Association (WUA) & Outlet In-Charge | Local warabandi roster display, turn scheduling, initial acknowledgement, measurement logs | 90 days (`medium_volatility`) |

Every official source captures `sourceName`, `authority`, `authorityLevel`, `jurisdiction`, `district`, `url` (HTTPS official domain), `issueDate`, `lastCheckedAt`, `reviewIntervalDays`, `bindingNature` (`binding_requirement` | `explanatory_note` | `unverified_submission`), `reviewStatus`, `hasConflict`, and `missingFields`.

## 4. Privacy Safeguards, Metadata Stripping & Residual Risks
- **PII Minimization:** Public intake, record contributions, flags, and drafts reject Aadhaar, PAN, Indian phone numbers, emails, IFSC, and 11+ digit bank/account numbers via `hasForbiddenCanalPII`.
- **Pre-Upload Disclosure & Sanitization:** Users must confirm the storage, retention, sharing, and residual-risk notice before selecting a file. `attachmentSafeUploadService.js` verifies magic bytes, blocks spoofed/encrypted/scripted PDFs, strips EXIF/GPS/XMP/IPTC/comments, clears PDF `/Info` fields, and deduplicates via SHA-256.
- **Residual Risks:** Automated browser sanitization cannot detect or blur names, phone numbers, plot numbers, or bank digits printed inside image pixels or unparsed PDF XMP streams. Users are instructed to mask sensitive details visually before selecting files.
- **Cross-Account Isolation:**
  - Client storage key `chs_irrigation_canal_v1` is registered in `STORAGE_INVENTORY_ALLOWLIST` (`consentRequired: true`), scoped under per-account buckets (`user:<actorId>` vs `guest`), and never stores raw file bytes.
  - Backend drafts are keyed by pseudonymous `actorRef` (`canl-<sha256(salt|actorId)>`) and return `403` on any cross-account read, overwrite, or delete.

## 5. Moderation, Corrections, Appeals & Limitations
- Unverified submissions (`unverified_submission` / `awaiting_verification`) never override binding statutory rules and are explicitly labeled in search/public views.
- Moderators must provide neutral reasons (`>= 5` chars) and cannot transition a source with unresolved conflicts or missing required fields into `approved` (`409`).
- Every state change appends an immutable hash-chained audit record (`prevHash` -> `entryHash`).
- `rejected` and `needs_correction` items can be appealed (`POST /api/irrigation-canal/appeals`), returning them to `awaiting_verification`.
- **Non-Submission Limitation:** Civic Help Setu never claims an official grievance was filed; exports and editable summaries retain source citations, verification dates, official external portal links, and an explicit non-submission disclaimer.

## 6. Safe Schema Migration & Rollback Plan
- **Client Schema (`chs-irrigation-canal/v1`):**
  - `migrateIrrigationCanalState(rawState)` non-destructively upgrades `chs-irrigation-canal/v0` records into `v1`, normalizing intake defaults and preserving checklist selections, sanitized attachment metadata, and summary text.
  - `rollbackIrrigationCanalState(v1State)` / `rollbackStoredIrrigationCanalState(...)` downgrades safely back to `chs-irrigation-canal/v0` without data loss.
- **Server Firestore Collections (`api/_lib/irrigationCanalStore.js`):**
  - `canalSources`, `canalPublicRecords`, `canalSubmissions`, `canalDrafts`, `canalAudit`.
  - Fails closed (`503 storage_unavailable`) in deployed environments when Firestore Admin SDK is unavailable.
  - Rollback procedure: retain additive fields on existing documents, revert API handler route wiring in `api/[...path].js` if needed while keeping Firestore documents intact.

## 7. Acceptance Metrics
- **Accuracy:** 100% of seeded official sources carry authority level, jurisdiction, HTTPS official URL (or explicit `missingFields` + `awaiting_verification` flag), `issueDate`, `lastCheckedAt`, and binding/explanatory/unverified distinction; stale/conflicting sources surface caution indicators deterministically.
- **Security & Privacy:** 0 PII leaks across public projections, logs, or `localStorage`; 100% backend enforcement (`401`/`403`) on private drafts, moderation queue, and audit logs; `409` duplicate suppression; `429` rate limiting on public writes; fail-closed salt/Firestore checks in production.
- **Accessibility:** Full keyboard `tablist` navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`), skip link, `<main>` landmark, visible `:focus-visible` outlines, `>= 44px` interactive touch targets, `aria-live` status updates, and `Unofficial UI translation` disclosure for `hi`/`bn`/`ta`.
- **Performance & Resilience:** Lazy-loaded route chunk, zero heavy media assets, low-bandwidth compact mode, offline bundled snapshot fallback, and responsive layout across mobile (`<= 768px`), tablet, and desktop with zero horizontal overflow.

## 8. Manual QA Checklist for Maintainers
1. Navigate to `/irrigation-canal` while signed out -> verify `Public Records & Search` shows stale/conflict/awaiting-verification warnings, binding vs explanatory badges, transparent ordering explanation, and that `Export Checklist (.md)` and `Export Evidence Index (.json)` download without login.
2. Apply combined filters (Jurisdiction = `Maharashtra`, Query = `rotation`, Sort = `Newest Record First`) -> verify match reasons update; enter gibberish query -> verify empty state renders; click `Reset all filters` -> verify the full list restores and the live region announces the reset.
3. Switch to `2. Water-Access Grievance Prep` via the `ArrowRight` key -> confirm the file input is disabled until the privacy disclosure checkbox is checked -> upload a spoofed `.png` -> verify rejection -> upload a JPEG with EXIF GPS -> verify metadata strip summary and residual-risk notice.
4. Enter a 10-digit phone number or Aadhaar in the grievance chronology -> verify the real-time PII alert blocks local saving.
5. Open `4. Summary, Review & Glossary` -> verify `Copy Reviewed Summary` and `Print Summary` stay disabled until the confirmation checkbox is checked -> edit summary text -> verify the checkbox resets and the buttons lock again.
6. Sign in as `citizen` vs `admin` -> verify the moderation queue is hidden/blocked (`403`) for citizens, visible for admins, blocks approving unresolved conflicts (`409`), and records hash-chained audit entries on valid moderation/appeal transitions.
