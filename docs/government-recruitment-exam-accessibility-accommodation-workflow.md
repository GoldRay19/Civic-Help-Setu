# Government Recruitment Exam Accessibility Accommodation Workflow (`#7499`)

## Route & Conflict-Free Registration
- **Route URL:** `/learn/government-recruitment-exam-accessibility-accommodation-workflow`
- **Auto-discovered route file:** [`src/learn/routes/government-recruitment-exam-accessibility-accommodation-workflow.js`](../src/learn/routes/government-recruitment-exam-accessibility-accommodation-workflow.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`.
  - **Zero edits** were required to `src/App.jsx`, `Navbar.jsx`, `package.json`, or any unrelated feature.
- **Related Civic Help Setu routes (cross-linked, not duplicated):**
  - `/accommodation-request` — Statutory RPwD Act 2016 accommodation request guide
  - `/learn/government-recruitment-application-correction-document-verification-planner` — Application correction & DV planner
  - `/learn/exam-accommodation-appeal-navigator` — Higher education exam accommodation navigator
  - `/provenance` — Data lineage & provenance explorer

## Informational-Only Governance Boundary
This feature strictly distinguishes **informational preparation guidance** from **official government decisions or submissions**:
- Every record maintains the schema invariant `officiallyConfirmed === false`.
- `checkRolePermission(roleId, 'canIssueOfficialDecision')` always returns `allowed: false`.
- The workspace never submits applications, validates disability certificates, logs into exam portals, or grants scribe/compensatory-time approvals.
- Final determinations belong solely to the recruiting commission, examination authority, or centre superintendent on official portals.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/government-recruitment-exam-accessibility-accommodation-workflow.js` | Conflict-free auto-discovered route entry. |
| `src/features/govtExamAccommodationWorkflow/schema.js` | 9 workflow stages, transition matrix, 6 RBAC roles, authority tiers, ambiguity enums, freshness/uncertainty enums, and schema validators. |
| `src/features/govtExamAccommodationWorkflow/privacy.js` | Allowlisted HTTPS-only official URL validation, credential/certificate prompt blocker, PII/medical/UDID/Aadhaar/PAN/name detection & redaction, masked case reference validator, and CWE-1236 CSV formula neutralization. |
| `src/features/govtExamAccommodationWorkflow/catalog.js` | Non-medical functional accommodation categories, official-source provenance directory with check/published dates, 5 jurisdiction configuration profiles, RACI authority matrix, related route cross-links, and 4 fictional illustrative sample cases. |
| `src/features/govtExamAccommodationWorkflow/engine.js` | Deterministic source freshness evaluator, jurisdiction config resolver, uncertainty derivation, RBAC & separation-of-duties checker, stage transition engine, ambiguity flag/resolve/escalate lifecycle, version diffing, non-destructive rollback drafts, privacy-safe intake builder, and safe JSON/CSV export generators. |
| `src/features/govtExamAccommodationWorkflow/storage.js` | Versioned browser `localStorage` (`chs.govt_exam_accommodation_workflow.v1`) with strict schema re-validation, prototype-pollution key filtering, corrupt-payload recovery, and SSR/private-mode memory fallback. |
| `src/features/govtExamAccommodationWorkflow/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/govtExamAccommodationWorkflow/WorkflowPanels.jsx` | Accessible panels for Case Queue, Review & Ambiguity Workbench, Sources & Config, Versions & Authority Matrix, and Privacy-Safe Intake Drafts. |
| `src/features/govtExamAccommodationWorkflow/GovtExamAccommodationWorkflow.jsx` | Main workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tablist navigation, simulated role switcher, offline banner, loading/error/retry states, compact print toggle, and live announcements. |
| `src/features/govtExamAccommodationWorkflow/workspace.css` | Mobile-first responsive CSS with high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |

### Workflow State Machine
```mermaid
flowchart LR
  intake_draft["Intake Draft"] --> source_verification["Source Verification"]
  source_verification --> authority_mapping["Authority & Jurisdiction"]
  authority_mapping --> accessibility_review["Accessibility Review"]
  accessibility_review --> readiness_compiled["Checklist Ready (Not Submitted)"]
  readiness_compiled --> awaiting_official_portal["Awaiting Official Portal"]
  intake_draft --> ambiguity_hold["Ambiguity Hold"]
  source_verification --> ambiguity_hold
  authority_mapping --> ambiguity_hold
  accessibility_review --> ambiguity_hold
  ambiguity_hold --> source_verification
  ambiguity_hold --> authority_mapping
  ambiguity_hold --> accessibility_review
  ambiguity_hold --> grievance_prepared["Grievance Prepared"]
  accessibility_review --> grievance_prepared
  readiness_compiled --> grievance_prepared
  awaiting_official_portal --> grievance_prepared
  grievance_prepared --> closed_informational["Closed (Informational)"]
  readiness_compiled --> closed_informational
  awaiting_official_portal --> closed_informational
  closed_informational --> intake_draft
```

### Data Model & Authority Relationships
- **Case Record (`validateAccommodationCaseSchema`)**: Uses a short `maskedCaseRef` (3–32 safe characters), `examTitle`, `jurisdictionId`, `authorityTier`, `stageId`, non-medical `accommodationCategoryIds`, `sourceIds`, `ambiguities[]`, immutable `history[]` snapshots, `provenance` (`illustrative_sample` | `user_entered`), and invariant `officiallyConfirmed: false`.
- **Roles (RBAC + Separation of Duties)**:
  1. `candidate_preparer` — Drafts functional needs & escalation guides; cannot resolve ambiguity holds.
  2. `support_coordinator` — Helps map jurisdictions & drafts; cannot resolve ambiguity holds.
  3. `policy_source_verifier` — Checks source freshness, updates local jurisdiction overrides, resolves ambiguity holds raised by others.
  4. `accessibility_reviewer` — Validates compliance readiness, compiles checklist packs, resolves ambiguity holds raised by others.
  5. `authority_observer` — Observer placeholder representing the external exam authority; cannot issue official decisions inside the app.
  6. `grievance_reviewer` — Prepares escalation pathways (GRO, CPGRAMS, CCPD/State Commissioner).
- **Separation of Duties (SoD)**: `resolveAmbiguity` rejects resolution attempts where `actorRole === ambiguity.raisedByRole`, requiring an independent reviewer role.

## Privacy-by-Design Controls
- **No credentials requested or accepted**: Prompts mentioning entering/sharing/uploading passwords, OTPs, PINs, API keys, login credentials, UDID cards, Aadhaar scans, or medical certificates are blocked.
- **No unnecessary sensitive case details**: Only non-medical functional categories are collected (`scribe_or_reader`, `compensatory_time`, `accessible_format`, `assistive_device_software`, `accessible_seating_access`, `rest_breaks_and_buffer`).
- **Automatic detection & redaction**: Free-text inputs scan and redact Aadhaar-like numbers, PAN, UDID numbers, phone numbers, emails, bank/IFSC, roll/certificate IDs, credentials, labeled names, and common medical/diagnosis keywords before saving.
- **Zero off-device transmission**: All drafts and config overrides stay in browser `localStorage` (with SSR/private-mode memory fallback).
- **Safe exports**: JSON exports omit raw sensitive tokens and preserve `officiallyConfirmed: false`; CSV exports apply CWE-1236 formula neutralization.

## Configuration Guidance
Baseline jurisdiction rule packs live in `src/features/govtExamAccommodationWorkflow/catalog.js` (`JURISDICTION_PROFILES`):
- `central_upsc_ssc` — Central Government (UPSC / SSC / DoPT)
- `state_mh_mpsc` — Maharashtra (MPSC / State Boards)
- `state_tn_tnpsc` — Tamil Nadu (TNPSC / State Recruitment) *(baseline source overdue — marked incomplete)*
- `state_ka_kpsc` — Karnataka (KPSC / District Centres)
- `autonomous_psu_district` — Autonomous / PSU / District Testing Centre *(generic profile — marked incomplete)*

To configure or override locally in the UI:
1. Open the **Sources & Config** tab.
2. Select **Policy & Source Verifier** in the simulated role switcher.
3. Choose a jurisdiction profile and adjust `freshnessWindowDays` (15–365), `advanceNoticeDays` (1–90), optional `customVerifiedDate`, and a local note.
4. Overrides are validated via `validateJurisdictionConfigOverride` and stored under `configOverrides` without mutating repository defaults. Click **Revert to default** to remove an override.

To add a new official portal host to the repository:
1. Add the exact lowercase hostname to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
2. Add the source entry to `OFFICIAL_SOURCES` in `catalog.js` with `ruleVersion`, `publishedDate`, `checkedDate`, and `freshnessWindowDays`.
3. Link its `id` in the relevant `JURISDICTION_PROFILES` entry.

## Manual Verification Steps
1. Run the dev server (`npm run dev`) and visit `/learn/government-recruitment-exam-accessibility-accommodation-workflow`.
2. Confirm the **Informational Guidance** and **Privacy-by-Design** banners appear immediately beneath the header, and storage mode shows `localStorage`.
3. **Case Queue**: Filter by stage, jurisdiction, and uncertainty state; confirm `EXA-SSC-2026-02` displays **Conflicting / Superseded Circulars** and **Ambiguity Hold**.
4. **Review & Ambiguity**:
   - Open `EXA-UPSC-2026-01` as **Policy & Source Verifier**; verify attempting to resolve the ambiguity raised by the same role shows a **Separation of Duties** warning/error.
   - Switch role to **Accessibility & Compliance Reviewer** and resolve the ambiguity with a note (8+ chars); verify a new version snapshot is added.
   - Try moving a case with open ambiguities or superseded circulars to **Checklist Ready** and confirm the blocker prevents progression.
5. **Sources & Config**: Verify all links open HTTPS `.gov.in`/`.nic.in` portals with visible published/checked dates and freshness badges (`Current`, `Aging`, `Stale`, `Conflicting Guidance`, `Superseded Circular`). Test saving and reverting a local jurisdiction override as **Policy & Source Verifier**.
6. **Versions & Authority**: Confirm immutable timeline entries, snapshot diff comparison, non-destructive **Restore as new draft**, and the RACI table marking official approval as **External**.
7. **New Draft (Privacy)**: Try entering a masked ref with Aadhaar/PAN digits (blocked), a credential upload prompt (blocked), and a medical diagnosis phrase (auto-redacted preview & redacted on save).
8. **Accessibility & Resilience**: Navigate tabs with `ArrowLeft`/`ArrowRight`/`Home`/`End`, switch language to **हिन्दी**, toggle **Compact print**, test **Export safe JSON/CSV**, and confirm `LearnRoutes.test.jsx` lists the new route on `/learn`.
