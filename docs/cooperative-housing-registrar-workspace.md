# Cooperative Housing Society Public Record and Registrar Complaint Preparation (#4350)

## 1. Existing Codebase Review & Gap Confirmation
Before implementing this capability, the existing repository was audited:
- `src/pages/ReraDisputeWorkspace.jsx` & `src/services/reraDisputeService.js` address builder/promoter RERA 2016 possession delay interest, defect liability, and escrow accounts—not cooperative housing society governance under state/multi-state Cooperative Societies Acts.
- `src/data/communityMediationScenarios/level3-rwa-caregiver-noise-levy-mediation.js` is a fictional mediation practice simulation game only.
- `src/pages/LegalSourceReviewWorkspace.jsx` manages generic legal templates.
- `src/data/services.js` mentions housing society NOC only inside tree-felling permissions.
- `src/services/attachmentSafeUploadService.js` provides client-side magic-byte checking, EXIF/XMP/IPTC stripping, PDF active-content blocking, PDF `/Info` clearing, and SHA-256 deduplication, and is reused directly.

**Conclusion:** No existing Civic Help Setu capability organizes cooperative housing society registration records, AGM/SGBM meeting summaries, statutory audit rectification records, member notices, multi-tier Cooperative Registrar authority guidance, and jurisdiction-specific complaint preparation.

## 2. Target Audiences, Permissions, Journey States & Explicit Non-Goals
- **Target Audiences:**
  1. Cooperative housing society flat owners and members verifying public registration, AGM/audit status, and member notices, or assembling a Registrar complaint packet.
  2. Managing Committee office-bearers preparing compliant statutory notices and shareable non-PII record summaries.
  3. Resident welfare volunteers and community paralegals organizing evidence checklists without registering accounts or collecting sensitive IDs.
  4. Verified Civic Help Setu reviewers and administrators moderating primary regulator citations, conflict flags, and public record submissions.
- **Permissions:**
  - **Public visitor (no sign-in):** Browse public projected records & official sources, search/filter/sort, evaluate Registrar complaint readiness, export `.md` checklists and `.json` evidence indexes without mandatory registration, and submit rate-limited PII-free public record contributions or source flags (`awaiting_verification`).
  - **Signed-in citizen:** All public capabilities + save/delete strictly account-isolated private complaint drafts and appeal `rejected` / `needs_correction` items.
  - **Verified reviewer / admin (server-verified via Clerk `publicMetadata` + frontend `PERMISSIONS['cooperativeHousing.review']` / `'cooperativeHousing.audit'`):** Inspect moderation queue, approve/correct/reject/retire sources and public records (cannot approve unresolved conflicts or incomplete sources), and inspect the hash-chained audit log.
- **Journey States:** `loading`, `ready`, `empty`, `offline`, `partial`, and `failure` (with explicit Retry), alongside workflow phases: public search -> statutory complaint preparation -> local sanitized evidence indexing -> editable summary review gate -> external official Registrar handoff.
- **Explicit Non-Goals:**
  - Does NOT submit complaints or statutory forms to any State Registrar, District Deputy Registrar, CRCS, or municipal authority.
  - Does NOT adjudicate membership disputes, share transfers, election validity, or financial award amounts.
  - Does NOT publish personal resident names, flat numbers, phone numbers, Aadhaar, PAN, IFSC, or unverified accusations publicly.

## 3. Responsible Authorities & Review Cadence
| Level | Example Authority | Scope | Default Review Interval |
|---|---|---|---|
| **Central** | Ministry of Cooperation & CRCS (`crcs.gov.in`) | Multi-State Cooperative Societies Act, 2002 (amended 2023) & Ombudsman | 180 days (`low_volatility`) |
| **State** | Maharashtra RCS (`sahakarayukta.maharashtra.gov.in`), Delhi RCS (`rcs.delhigovt.nic.in`), Karnataka RCS (`sahakara.karnataka.gov.in`), UP RCS (`cooperative.up.gov.in`) | State Co-op Acts, Model Bye-Laws, statutory audit & dispute rules | 90 days (`medium_volatility`) |
| **District** | District Deputy Registrar (DDR) / Zonal Assistant Registrar (ARCS) | Section 75/79/82/101 complaints, record inspection orders, deemed conveyance | 30 days (`high_volatility`) |
| **Municipal** | Municipal Building Proposal & Structural Audit Cells (`portal.mcgm.gov.in`, `mcdonline.nic.in`) | Occupation Certificate (OC) & >30-year structural stability audits | 30 days (`high_volatility`) |
| **Institutional** | Society General Body, Managing Committee & Certified Cooperative Auditor Panel | AGM/SGBM notices, minute registers, Form O audit rectification | 90 days (`medium_volatility`) |

Every official source captures `sourceName`, `authority`, `authorityLevel`, `jurisdiction`, `district`, `url` (HTTPS official domain), `issueDate`, `lastCheckedAt`, `reviewIntervalDays`, `bindingNature` (`binding_requirement` | `explanatory_note` | `unverified_submission`), `reviewStatus`, `hasConflict`, and `missingFields`.

## 4. Privacy Safeguards, Metadata Stripping & Residual Risks
- **PII Minimization:** Public intake, record contributions, flags, and drafts reject Aadhaar, PAN, Indian phone numbers, emails, IFSC, and 11+ digit bank/account numbers via `hasForbiddenCooperativePII`.
- **Pre-Upload Disclosure & Sanitization:** Users must confirm the storage, retention, sharing, and residual-risk notice before selecting a file. `attachmentSafeUploadService.js` verifies magic bytes, blocks spoofed/encrypted/scripted PDFs, strips EXIF/GPS/XMP/IPTC/comments, clears PDF `/Info` fields, and deduplicates via SHA-256.
- **Residual Risks:** Automated browser sanitization cannot detect or blur names, phone numbers, flat numbers, or bank digits printed inside image pixels or unparsed PDF XMP streams. Users are instructed to mask sensitive details visually before selecting files.
- **Cross-Account Isolation:**
  - Client storage key `chs_cooperative_housing_v1` is registered in `STORAGE_INVENTORY_ALLOWLIST` (`consentRequired: true`), scoped under per-account buckets (`user:<actorId>` vs `guest`), and never stores raw file bytes.
  - Backend drafts are keyed by pseudonymous `actorRef` (`cohs-<sha256(salt|actorId)>`) and return `403` on any cross-account read, overwrite, or delete.

## 5. Moderation, Corrections, Appeals & Limitations
- Unverified submissions (`unverified_submission` / `awaiting_verification`) never override binding statutory rules and are explicitly labeled in search/public views.
- Moderators must provide neutral reasons (`>= 5` chars) and cannot transition a source with unresolved conflicts or missing required fields into `approved` (`409`).
- Every state change appends an immutable hash-chained audit record (`prevHash` -> `entryHash`).
- `rejected` and `needs_correction` items can be appealed (`POST /api/cooperative-housing/appeals`), returning them to `awaiting_verification`.
- **Non-Submission Limitation:** Civic Help Setu never claims an official Registrar complaint was filed; exports and editable summaries retain source citations, verification dates, official external portal links, and an explicit non-submission disclaimer.

## 6. Safe Schema Migration & Rollback Plan
- **Client Schema (`chs-coop-housing/v1`):**
  - `migrateCooperativeHousingState(rawState)` non-destructively upgrades `chs-coop-housing/v0` records into `v1`, normalizing intake defaults and preserving checklist selections, sanitized attachment metadata, and summary text.
  - `rollbackCooperativeHousingState(v1State)` / `rollbackStoredCooperativeHousingState(...)` downgrades safely back to `chs-coop-housing/v0` without data loss.
- **Server Firestore Collections (`api/_lib/cooperativeHousingStore.js`):**
  - `coopHousingSources`, `coopHousingPublicRecords`, `coopHousingSubmissions`, `coopHousingDrafts`, `coopHousingAudit`.
  - Fails closed (`503 storage_unavailable`) in deployed environments when Firestore Admin SDK is unavailable.
  - Rollback procedure: retain additive fields on existing documents, revert API handler route wiring in `api/[...path].js` if needed while keeping Firestore documents intact.

## 7. Acceptance Metrics
- **Accuracy:** 100% of seeded official sources carry authority level, jurisdiction, HTTPS official URL (or explicit `missingFields` + `awaiting_verification` flag), `issueDate`, `lastCheckedAt`, and binding/explanatory/unverified distinction; stale/conflicting sources surface caution indicators deterministically.
- **Security & Privacy:** 0 PII leaks across public projections, logs, or `localStorage`; 100% backend enforcement (`401`/`403`) on private drafts, moderation queue, and audit logs; `409` duplicate suppression; `429` rate limiting on public writes; fail-closed salt/Firestore checks in production.
- **Accessibility:** Full keyboard `tablist` navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`), skip link, `<main>` landmark, visible `:focus-visible` outlines, `>= 44px` interactive touch targets, `aria-live` status updates, and `Unofficial UI translation` disclosure for `hi`/`bn`/`ta`.
- **Performance & Resilience:** Lazy-loaded route chunk, zero heavy media assets, low-bandwidth compact mode, offline bundled snapshot fallback, and responsive layout across mobile (`<= 768px`), tablet, and desktop with zero horizontal overflow.

## 8. Manual QA Checklist for Maintainers
1. Navigate to `/cooperative-housing` while signed out -> verify `Public Records & Search` shows stale/conflict/awaiting-verification warnings, binding vs explanatory badges, transparent ordering explanation, and that `Export Checklist (.md)` & `Export Evidence Index (.json)` download without login.
2. Apply combined filters (Jurisdiction = `Maharashtra`, Query = `AGM`, Sort = `Newest Record First`) -> verify match reasons update; enter gibberish query -> verify empty state renders; click `Reset all filters` -> verify full list restores and live region announces reset.
3. Switch to `2. Registrar Complaint Prep` via `ArrowRight` key -> confirm file input is disabled until privacy disclosure checkbox is checked -> upload a spoofed `.png` -> verify rejection -> upload a JPEG with EXIF GPS -> verify metadata strip summary and residual-risk notice.
4. Enter a 10-digit phone number or Aadhaar in complaint chronology -> verify real-time PII alert blocks saving locally.
5. Open `4. Summary, Review & Glossary` -> verify `Copy Reviewed Summary` and `Print Summary` stay disabled until confirmation checkbox is checked -> edit summary text -> verify checkbox resets and buttons lock again.
6. Sign in as `citizen` vs `admin` -> verify moderation queue is hidden/blocked (`403`) for citizens, visible for admins, blocks approving unresolved conflicts (`409`), and records hash-chained audit entries on valid moderation/appeal transitions.

## 9. Audit Filing & Member Information Guide Extension (#6128)
Rather than creating a duplicate service page, the existing `/cooperative-housing` workspace (`CooperativeHousingWorkspace`) was extended with **Tab 5: `5. Audit Filing & Member Guide`** (also reachable via `/cooperative-housing?tab=audit`).

### Data Model & Sources
- Defined in `src/data/cooperativeHousingData.js` (`AUDIT_JURISDICTION_TIERS`, `AUDIT_GUIDE_RECORDS`, `AUDIT_MEMBER_JOURNEY_STEPS`, `AUDIT_GLOSSARY_TERMS`).
- Keeps **5 jurisdiction tiers strictly separated**: `national` (CRCS / MSCS Act), `state` (Maharashtra, Delhi, Karnataka, Uttar Pradesh), `district` (DDR / ARCS), `municipal` (structural audit / OC cell), and `agency` (certified panel auditor guidance).
- Every record models `issuingAuthority`, `jurisdictionTier`, `jurisdiction`, `sourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `availabilityStatus`, `version`, `supersedesId`, `supersededBy`, `hasConflict`, and `amendmentHistory`.
- Uses only existing official `.gov.in` / `.nic.in` portal URLs already documented in this repository (`crcs.gov.in`, `indiacode.gov.in`, `rtionline.gov.in`, `pgportal.gov.in`, `sahakarayukta.maharashtra.gov.in`, `mahasahakar.maharashtra.gov.in`, `rcs.delhigovt.nic.in`, `sahakara.karnataka.gov.in`, `cooperative.up.gov.in`, `portal.mcgm.gov.in`).
- **Non-fabrication guarantee:** Does not hardcode live filing statuses, unverified deadlines, exact fee tables, approvals, or personal officer phone/email contacts.

### Provenance, Governance, Privacy & Journey
- Domain logic in `src/services/cooperativeHousingService.js`:
  - `redactSensitiveAuditText`: redacts Aadhaar, PAN, phone numbers, emails, IFSC, OTP/password/passcode/MPIN/CVV/biometric values, JWTs, and 11–18 digit numbers from logs, notes, and printable exports.
  - `validateAuditGuideRecord` & `evaluateAuditGuideStatus`: flags `superseded`, `conflicting`, `incomplete`, `unavailable`, and `stale` records.
  - `detectDuplicateAuditGuideRecords`: deterministic jurisdiction + authority + rule + effective date + version duplicate detection.
  - `filterAuditGuideByJurisdiction`: keeps all 5 rule tiers separate and labelled.
  - `evaluateAuditMemberJourney` & `buildAuditGuidePrintableSummary`: tracks plain-language step progress (`role="progressbar"`), required vs optional evidence, official next step, draft recovery (`chs_cooperative_housing_v1` additive `auditGuide` field), and printable summary separating `user_entered` notes from `official_source` records.
  - `createAuditGuideRegistry`: supports RBAC-gated reviewer notes, status flagging, record superseding with amendment preservation, duplicate rejection, and hash-chained change history.

### Verification Commands
```bash
npx vitest run src/services/cooperativeHousingService.test.js src/services/cooperativeHousingStorage.test.js src/pages/CooperativeHousingWorkspace.test.jsx tests/cooperative-housing-regression.test.jsx
```
