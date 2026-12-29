# Public Government College Anti-Ragging Complaint Process and Support Referral Navigator (#5235)

## 1. Scope & Existing Anti-Ragging Coverage

Before designing this feature, existing anti-ragging routes and services in Civic Help Setu were audited:

| Existing Module / Route | Behaviour | How #5235 Expands Without Breaking Existing Routes |
|---|---|---|
| `/anti-ragging-support` (`src/pages/StudentGuide4514.jsx`) | Static 4-phase checklist with generic prompt labels. | Preserved intact for backward compatibility. |
| `src/services/issue3290AntiRaggingGuideService.js` | Standalone helper module explaining UGC 2009/2016 rules and situation routing. | Preserved intact without UI collisions. |
| `/learn/government-college-anti-ragging-reporting-guide` (`src/features/collegeAntiRaggingGuide/`) | Generic source-register template without pre-verified emergency/state records, evidence validation, search filters, or backend moderation. | Preserved intact. |
| `/nsoc26-guides` (`university-anti-ragging-complaint-process-support-directory.js`) | Static guide summary card. | Preserved intact. |

Issue `#5235` delivers a dedicated end-to-end navigator at `/government-college-anti-ragging-navigator` (aliases `/college-anti-ragging-navigator`, `/services/government-college-anti-ragging-navigator`, and `/learn/government-college-anti-ragging-navigator`).

## 2. User Journey, Entry Points, Permissions & States

- **Intended Users:** Affected government college students/freshers, parents/legal guardians, hostel residents/bystanders, and faculty/wardens/squad members.
- **Entry Points:**
  1. Always-visible **Immediate Safety & Emergency Banner** (`112`, `108/102`, `1800-180-5522`, `14416`, `15100`).
  2. **Tab 1 — Safety & Process Workflow:** Risk triage (`Immediate Physical Safety First` vs `Institutional & Helpline Process`), completion state machine (`not_started` -> `safety_triaged` -> `channel_verified` / `emergency_dispatched_externally` / `incomplete_fallback_routed` -> `checklist_prepared` -> `ready_for_official_handoff` -> `handoff_recorded_externally` -> `escalation_planned` -> `closed_or_resolved`), and 5-stage statutory timeline.
  3. **Tab 2 — College & Authority Directory:** Plain-language + official-term search, 6-facet filters (`jurisdiction`, `locality`, `authority`, `date`, `recordType`, `status`), deterministic sorting, result counts, reset button, per-result match reasons, linked records/version history, conflict/missing-field disclosures, and external handoff confirmation.
  4. **Tab 3 — Confidentiality & Support:** Policy-backed explanation of confidential complaints, parent/guardian filing, anonymous inspection tips (with corroboration limits), and non-anonymous direct police FIRs, plus Tele-MANAS (`14416`) and NALSA (`15100`) referrals.
  5. **Tab 4 — Private Checklist & Evidence:** Consent-gated device-local draft (`chs_gov_college_anti_ragging_v1`), local EXIF/GPS/DocInfo stripping (rejecting executables/SVG/HTML/scripted PDFs), separation of official statutory dates vs user-entered reminders, and editable redacted export.
  6. **Tab 5 — Updates, Corrections & Moderation:** Zero-PII public correction reporting and Clerk-authenticated admin review & append-only audit log.
- **Permissions:**
  - **Public / Guest:** Read verified directory and redacted overlays; use local checklist without an account; submit zero-PII directory corrections (`POST /corrections`, rate-limited & single-flight protected).
  - **Signed-in Citizen:** Per-user isolated local draft (`user_<id>` scope).
  - **Maintainer (`admin` role via Clerk `publicMetadata.role`):** Server-enforced review transitions, correction resolution, jurisdiction scoping (`*` or State code), and append-only audit inspection (`GET /reviews`, `GET /audit`, `POST /review`, `POST /correction-decision`).

## 3. Data Ownership, Review Cadence & Moderation Responsibilities

- **Data Ownership:** Central statutory norms trace to UGC (`ugc.gov.in`, `antiragging.in`, `samadhaan.ugc.ac.in`), MHA (`112.gov.in`), MoHFW (`telemanas.mohfw.gov.in`), and NALSA (`nalsa.gov.in`). State higher-education entries trace to official state portals (`higheredn.delhi.gov.in`, `highereducation.up.gov.in`, `dhepune.gov.in`, `tndce.tn.gov.in`, `dce.karnataka.gov.in`, `banglaruchchashiksha.wb.gov.in`).
- **Source-Review Cadence:**
  - `emergency_channel` / `institutional_contact`: **90 days**
  - `reporting_channel` / `support_referral`: **120 days**
  - `circular_amendment` / `process_stage`: **180 days**
  - `statutory_regulation`: **365 days**
  - Records past cadence, missing valid dates, future-dated, `unavailable`, `superseded`, `conflicting`, or `unverified_observation` automatically set `canPresentAsCurrentVerified = false`.
- **Moderation Responsibilities:** Maintainers verify suggested HTTPS URLs, publish amendments/superseding transitions with rationale (never deleting historical versions), and resolve zero-PII user discrepancy reports with optimistic concurrency (`expectedRevision`). Unreviewed user submissions remain `pending_review` and never mutate public records automatically.

## 4. Privacy Boundaries, Non-Goals & Limitations

- **No Incident Publishing / No Sensitive PII:** Student names, accused names, hostel room numbers, roll numbers, Aadhaar, PAN, phones, personal emails, OTPs, passwords, bank/UPI details, and raw attachment bytes are blocked from storage, correction APIs, and public views.
- **Not a Government Portal:** Civic Help Setu never files anti-ragging complaints, adjudicates allegations, or guarantees disciplinary/legal outcomes. External handoff panels explicitly warn `Leaves Civic Help Setu → Official External Channel`.
- **Limitations:** Individual government college warden/Anti-Ragging Squad phone extensions rotate each academic term and are intentionally marked `missing`/`unavailable` rather than fabricated; users are routed to college noticeboards and the 24x7 National Anti-Ragging Helpline (`1800-180-5522`).

## 5. Schema Migration & Rollback Strategy

- **Forward Migration (`1.0.0` -> `1.1.0`):** `migrateDraftToV110()` initializes `selectedRole`, `selectedInstitutionId`, `confidentialityChoice`, `userReminders`, `evidenceInventory`, `externalHandoffs`, and `userReviewConfirmed` while retaining all `1.0.0` fields.
- **Safe Rollback (`1.1.0` -> `1.0.0`):** `rollbackDraftToV100()` restores `schemaVersion: '1.0.0'` with `workflowState`, `selectedStateCode`, `checkedIds`, `privateChecklistNotes`, and `updatedAt` without losing core checklist progress.
- **Firestore Deny-by-Default Posture:** Server collections (`antiRaggingNavigatorReviews`, `antiRaggingNavigatorCorrections`, `antiRaggingNavigatorAudit`) are accessed exclusively via the Vercel serverless handler using the Firebase Admin SDK; client direct reads/writes are denied by the catch-all deny rule in `firebase/firestore.rules`.
