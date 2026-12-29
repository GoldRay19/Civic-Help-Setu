# Construction Worker Welfare Benefit Portability & Renewal Engine (`#7501`)

Route: `/learn/construction-worker-welfare-benefit-portability-renewal-engine`
Feature directory: `src/features/constructionWorkerPortabilityRenewalEngine/`

## 1. Purpose & Informational Boundary

This feature provides a governed, accessible, offline-resilient planning and triage workspace for **Building and Other Construction Workers (BOCW)** welfare benefit **renewal** and **inter-state portability**.

It explicitly separates:

- **Informational guidance** (`informational_guidance`)
- **Preparation checklists** (`preparation_checklist`)
- **Reviewer triage notes** (`reviewer_triage_note`)
- **Official statutory decisions** (`official_authority_decision` — performed exclusively outside this app by State BOCW Welfare Boards and District Labour Offices)

## 2. Architecture Notes

All code is self-contained inside `src/features/constructionWorkerPortabilityRenewalEngine/` and auto-discovered via a single route file in `src/learn/routes/`. Zero shared application shell files (`src/App.jsx`, global CSS, or backend schemas) are modified.

| Module | Responsibility |
| --- | --- |
| `schema.js` | Versioned data model, workflow stages, transition matrix, role constants, date/case/config validators, version-history entry builder |
| `privacy.js` | Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; detects/redacts Aadhaar, PAN, phone, email, bank account, IFSC, UPI, BOCW/e-Shram IDs, OTP/PIN/passwords, and personal names; strips disallowed upload/credential keys |
| `catalog.js` | Official-source provenance registry (HTTPS URLs, published & last verified dates, freshness windows, conflict flags), jurisdiction rules (Central baseline + 6 states), benefit portability metadata, role/authority matrix, ambiguity templates, invented practice cases |
| `engine.js` | Pure deterministic evaluator for source freshness, effective jurisdiction config resolution, renewal/grace/lapse math, portability compatibility, dual-registration risk, ambiguity auto-detection & resolution, role-guarded transitions, and sanitized export summary |
| `storage.js` | Consent-gated `localStorage` persistence with memory fallback, corruption recovery, pre-save redaction, disallowed-key stripping, and bounded version-history retention (`MAX_HISTORY_ENTRIES = 40`) |
| `translations.js` | Bilingual English / Hindi interface strings |
| `workspace.css` | Responsive, WCAG-focused, reduced-motion-safe scoped styles under `.cwbp-*` |
| `EnginePanels.jsx` | Accessible panels for Case Setup, Assessment, Workflow Stages, Governance/Config, Ambiguity Queue, Sources & Version History, and Privacy/Export |
| `ConstructionWorkerPortabilityRenewalEngine.jsx` | Main container with skip link, single `<h1>`, disclaimer banner, keyboard-navigable tablist, offline/online status announcer, preview states (`normal` / `loading` / `empty` / `error`), and consent-gated persistence |

### Workflow Stages

1. `intake_orientation` — Capture non-sensitive case facts and confirm guidance boundary.
2. `renewal_check` — Evaluate age window, 90-day work days, expiry/grace/condonation status.
3. `portability_check` — Compare origin and destination boards, cycle mismatch, NOC flags, and dual-registration risk.
4. `evidence_readiness` — Local checklist verification only (zero file uploads).
5. `ambiguity_review` — Reviewer triages rule conflicts, stale sources, lapse edge cases, and integrity flags.
6. `official_handoff` — Blocked if any `blocking` ambiguity remains open/under review. External submission only.
7. `post_submission_followup` — Track non-sensitive milestone follow-up and escalation tiers.
8. `closed_archived` — Conclude guidance and optionally clear browser-stored state.

### Role & Authority Model

- **Informational-aid roles** (`worker_applicant`, `field_facilitator`, `case_reviewer`, `source_steward`): Cannot claim official benefit approval or statutory decisions.
  - Only `case_reviewer` and `source_steward` (or external official roles in simulation) can resolve ambiguity items.
  - Only `source_steward` (or `state_board_nodal_officer` in simulation) can validate and apply local jurisdiction config overrides.
- **External statutory authority roles** (`district_labour_officer`, `state_board_nodal_officer`): Represented solely to model real-world authority boundaries and escalation targets.

## 3. Configuration Guidance

Jurisdiction rules live in `JURISDICTION_CONFIGS` inside `catalog.js`. Every entry supports:

- `id`, `name`, `boardName`, `boardShortName`, `configVersion`, `effectiveFrom`
- `ageMin`, `ageMax`
- `workDaysRequired`, `workDaysWindowMonths`
- `renewalCycleMonths`, `renewalWindowDaysBeforeExpiry`, `gracePeriodDays`, `condonationPossibleAfterGrace`
- `portabilityProtocol`, `interStateNocRequired`, `onlineRenewalAvailable`, `dualRegistrationCheckRequired`, `cscAssistedSubmission`
- `escalationTierLabel`, `officialPortalSourceId`, `ruleNotes`, `uncertaintyFlags`, `sourceIds`

To add or update a state/UT board:

1. Add or update its official source record in `OFFICIAL_SOURCES` with an exact `https://` URL, `publishedDate`, `lastVerifiedDate`, `freshnessWindowDays`, and `uncertainty` flag.
2. Add or update the corresponding entry in `JURISDICTION_CONFIGS`. Ensure it passes `validateJurisdictionConfig()`.
3. Append a new entry to `INITIAL_VERSION_HISTORY` describing the circular or verification change and citing `sourceIds`.
4. Run the test suite to confirm all schema, provenance, and UI tests pass.

## 4. Privacy-by-Design Guarantees

- Zero credential inputs (`password`, `otp`, `mpin`, `cvv`, etc.).
- Zero file upload inputs (`input[type="file"]` is absent and upload keys are stripped before storage).
- Client-side regex redaction removes Aadhaar, PAN, phone, email, bank account, IFSC, UPI, BOCW/e-Shram card numbers, and labeled personal names before saving or exporting.
- Persistence is **strictly consent-gated** (writes nothing unless the user explicitly ticks consent) and stored locally in the browser only.
- Export safety scan flags any remaining sensitive patterns in the sanitized JSON summary preview.

## 5. Manual Verification Steps

1. Navigate to `/learn/construction-worker-welfare-benefit-portability-renewal-engine`.
2. Confirm a single `<h1>`, prominent **Informational Guidance Only** notice, zero file/password inputs, and responsive layout at 360px and 1280px viewports.
3. Use keyboard navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`) across all 7 tabs and verify visible focus outlines.
4. Load **Invented Case B** (dual-board overlap + Delhi NOC):
   - Switch to **3. Workflow Stages** and confirm progression into **Official Portal Handoff** is blocked due to active blocking ambiguities.
   - Switch to **5. Ambiguity Queue**, change **Active Role** to **Trained Case Reviewer**, record a rationale (≥10 chars) to resolve `AMB_DUAL_REGISTRATION`, and verify the event appears in **6. Sources & History**.
5. On **4. Roles & Config**, verify a Worker role is denied config override, then switch to **Policy / Source Steward** and apply a valid override; confirm it logs in Version History.
6. On **1. Case & Corridor**, test invalid age (e.g., `12`), toggle emergency & money-demand alerts, and paste a dummy phone/Aadhaar string into Notes to confirm live privacy redaction warning.
7. On **6. Sources & History**, verify official HTTPS links, published/verified dates, freshness badges (`Fresh`, `Stale`, `Conflict`), and immutable version entries.
8. Toggle **Language** between English and Hindi, preview `Loading` / `Empty` / `Error` states with **Retry workspace**, and verify offline/online live-region announcement.
9. On **7. Privacy & Export**, verify saving is blocked without consent, then check consent, save, reload, confirm state persists without sensitive values, and click **Clear saved data**.

## 6. Automated Verification Commands

```bash
npx vitest run src/features/constructionWorkerPortabilityRenewalEngine src/learn/LearnRoutes.test.jsx
npx eslint src/features/constructionWorkerPortabilityRenewalEngine src/learn/routes/construction-worker-welfare-benefit-portability-renewal-engine.js
npm run lint:security
```
