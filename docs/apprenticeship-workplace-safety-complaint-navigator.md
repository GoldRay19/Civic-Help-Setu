# Apprenticeship Workplace Safety Complaint & Authority Navigator (`#7500`)

Route: `/learn/apprenticeship-workplace-safety-complaint-navigator`
Feature directory: `src/features/apprenticeshipWorkplaceSafetyNavigator/`

## 1. Purpose & Informational Boundary

This feature implements a governed, accessible, responsive, privacy-by-design workflow for navigating **apprenticeship workplace safety complaints** and **multi-authority relationships** in India.

It explicitly distinguishes between:

- **Informational guidance** (`informational_guidance`) — local routing explanations generated from public sources.
- **Preparation checklist** (`preparation_checklist`) — offline readiness reminders with zero file uploads.
- **Reviewer triage notes** (`reviewer_triage_note`) — internal ambiguity-resolution rationales that do not bind any authority.
- **External official submission** (`external_official_submission`) — filed directly by the apprentice on verified official HTTPS government portals outside this tool.
- **Official authority decision** (`official_authority_decision`) — issued solely by statutory authorities (RDSDE / State Apprenticeship Adviser, BOAT/BOPT, DISH / Factory Inspectorate, DGMS, ICC / SHe-Box, Labour Dept).

## 2. Architecture Notes

The feature is strictly self-contained inside `src/features/apprenticeshipWorkplaceSafetyNavigator/` and auto-discovered by `src/learn/LearnRoutes.jsx` via a single file in `src/learn/routes/`. Zero shared shell files (`src/App.jsx`, global CSS, `package.json`) are modified.

| Module | Responsibility |
| --- | --- |
| `schema.js` | Versioned data model (`SCHEMA_VERSION = '1.0.0'`), 8 workflow stages, decision-boundary taxonomy, user role permissions, authority relationship types, validation utilities, immutable version-history builder |
| `privacy.js` | Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; strips disallowed credential/PII/upload keys, detects & redacts sensitive text, enforces HTTPS-only URLs without query tokens, CSV formula protection, export safety audit |
| `catalog.js` | Official-source provenance registry (HTTPS URLs, `publishedDate`, `lastVerifiedDate`, `freshnessWindowDays`, uncertainty/conflict flags), jurisdiction configs (`IN` + `MH`, `KA`, `TN`, `UP`, `WB`, `DL`), specialist authority definitions, non-upload checklist, baseline version history, and 4 invented practice cases |
| `engine.js` | Pure deterministic evaluators for source freshness, effective jurisdiction config resolution, steward-guarded overrides, safety urgency triage, authority relationship graph (`nodes` + `edges`), auto-detected ambiguities & reviewer triage, role-guarded stage transitions, escalation windows, and privacy-audited export summaries |
| `storage.js` | Strictly opt-in consent-gated `localStorage` persistence with in-memory fallback, pre-save redaction, disallowed-key stripping, schema sanitization, bounded history (`MAX_VERSION_HISTORY_ENTRIES = 50`), and corruption recovery |
| `translations.js` | Bilingual English / Hindi UI strings |
| `workspace.css` | Responsive (360px–1280px+), WCAG AA contrast, visible `:focus-visible`, and `prefers-reduced-motion` scoped CSS under `.awsn-*` |
| `NavigatorPanels.jsx` | Accessible tab panels for Intake, Authorities, Workflow, Roles & Config, Ambiguity Queue, Sources & History, and Privacy & Export |
| `ApprenticeshipWorkplaceSafetyNavigator.jsx` | Main container with skip link, single `<h1>`, disclaimer & emergency banners, keyboard-navigable ARIA tablist, live-region network announcements, preview states (`normal` / `loading` / `empty` / `error`), and consent-gated persistence |

### Workflow Stages

1. `intake_safety_triage` — Immediate danger, injury, minor, retaliation risk & non-sensitive facts.
2. `jurisdiction_authority_mapping` — Resolve Central, State, sector (factory / mine / service), and scheme authorities.
3. `guidance_boundary_check` — Confirm official source dates, transition uncertainties, and non-official boundary.
4. `evidence_readiness` — Offline-only evidence checklist (zero uploads).
5. `ambiguity_review` — Trained reviewer / steward resolves or escalates blocking and advisory ambiguities.
6. `official_handoff` — External official HTTPS portal handoff (hard-blocked while any `blocking` ambiguity remains open).
7. `followup_escalation` — Non-sensitive milestone tracking and indicative escalation windows.
8. `closed_archived` — End local session and optionally clear browser-stored state.

### User Roles & Authority Relationships

- **Informational-aid roles**: `apprentice_reporter`, `support_facilitator`, `case_reviewer`, `source_steward`.
  - Only `case_reviewer` and `source_steward` (or external roles in modeling) can resolve/escalate ambiguities.
  - Only `source_steward` can apply validated local jurisdiction config overrides.
- **External statutory authority roles** (modeled for boundary clarity only): `apprenticeship_adviser`, `safety_inspectorate_officer`.
- **Authority relationship types**: `primary_submission`, `contract_training_oversight`, `parallel_safety_inspection`, `specialist_channel`, `escalation_oversight`, `emergency_response`.

## 3. Configuration Guidance

Jurisdiction overlays are defined in `JURISDICTION_CONFIGS` inside `catalog.js`. Each record requires:

- `id` (uppercase code), `name`, `configVersion` (semver), `effectiveFrom` (`YYYY-MM-DD`)
- `stateAdviserBody`, `statePortalSourceId`, `rdsdeSourceId`, `natsBoardName`, `natsBoardSourceId`
- `safetyInspectorateName`, `safetyInspectorateSourceId`, `labourEscalationLabel`
- `internalResponseIndicativeDays` (1–60), `externalFollowupIndicativeDays` (3–120), `escalationThresholdDays` (`>= external` and `<= 180`)
- `oshTransitionUncertain`, `statutoryNotes`, `uncertaintyFlags`, `sourceIds` (non-empty array referencing `OFFICIAL_SOURCES`)

To add or update a state/UT configuration:

1. Add or update its source record in `OFFICIAL_SOURCES` with an exact `https://` URL, `publishedDate`, `lastVerifiedDate`, `freshnessWindowDays`, and `uncertainty`/`conflictNote` when applicable.
2. Add or update the state entry in `JURISDICTION_CONFIGS` and ensure it passes `validateJurisdictionConfig()`.
3. Append a provenance entry to `INITIAL_VERSION_HISTORY` citing the updated `sourceIds`.
4. Run the verification commands below.

## 4. Privacy-by-Design Guarantees

- Zero credential inputs (`password`, `otp`, `mpin`, `cvv`, tokens).
- Zero file upload controls (`<input type="file">`) — upload keys are recursively stripped.
- Client-side detection & redaction removes emails, phone numbers, Aadhaar, PAN, IFSC, UPI, bank numbers, apprenticeship/ESIC/UAN IDs, OTP/PIN/passwords, secrets, coordinates, reference IDs, and labeled personal names.
- All persistence is opt-in (requires explicit consent checkbox) and browser-local only.
- Exported JSON summary runs `auditExportSafety()` and displays pass/warning status.

## 5. Manual Verification Steps

1. Open `/learn/apprenticeship-workplace-safety-complaint-navigator`.
2. Confirm a single `<h1>`, prominent **Informational Guidance Only** notice, zero file/password inputs, and responsive layout at 360px and 1280px viewports.
3. Navigate all 7 tabs using keyboard arrows (`ArrowRight`, `ArrowLeft`, `Home`, `End`) and confirm visible focus outlines.
4. Load **Practice Case B — Quarry / Mine Dual-Authority Ambiguity (WB, NATS)**:
   - Confirm the red **Immediate Danger / Medical Emergency** banner appears.
   - Open **2. Authorities** and confirm `DGMS` overrides the State Factory Inspectorate and all links use `https://`.
   - Open **3. Workflow** and confirm progression to **Official Handoff** is blocked by active blocking ambiguities.
   - Open **4. Roles & Config**, verify `Apprentice / Reporter` is denied config override, then switch to **Policy / Source Steward** and apply a valid override (confirm audit entry appears in **6. Sources & History**).
   - Open **5. Ambiguity Queue**, resolve `AMB_MINES_DUAL_AUTHORITY` and `AMB_CONTRACT_STATUS` with rationales (≥ 10 chars), and confirm handoff gate clears.
5. Load **Practice Case C** (KA stale source + under-18 minor) and verify stale-source and safeguarding alerts appear.
6. On **1. Safety Intake**, enter a dummy phone number or Aadhaar in Notes and verify the live privacy warning and **Redact sensitive text now** button work.
7. Toggle **भाषा: हिन्दी**, test preview states (`Loading` / `Empty` / `Error` + **Retry workspace**), and inspect **6. Sources & History** for dates, freshness states, and version lineage.
8. On **7. Privacy & Export**, verify save/load is blocked without consent, then check consent, save, reload, and click **Clear saved data**.

## 6. Automated Verification Commands

```bash
npx vitest run src/features/apprenticeshipWorkplaceSafetyNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/apprenticeshipWorkplaceSafetyNavigator src/learn/routes/apprenticeship-workplace-safety-complaint-navigator.js
npm run lint:security
npm run build
```
