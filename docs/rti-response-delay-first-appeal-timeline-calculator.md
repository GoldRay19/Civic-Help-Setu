# RTI Response Delay and First-Appeal Timeline Calculator (`#7507`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/rti-response-delay-first-appeal-timeline-calculator`
  - Registry file: [`src/learn/routes/rti-response-delay-first-appeal-timeline-calculator.js`](../src/learn/routes/rti-response-delay-first-appeal-timeline-calculator.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. **Zero modifications** are needed to `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or shared locale files.
- **Related Civic Help Setu workflows (cross-linked, not duplicated):**
  - `/learn/rti-application-transfer-first-appeal-checklist`
  - `/learn/rti-second-appeal-hearing-preparation`
  - `/learn/public-records-retention-destruction-explorer`
  - `/provenance`

## Informational Guidance vs. Official Decision Boundary
This tool is strictly an **informational timeline calculator and governance workbench**. It does **not**:
- submit RTI applications, First Appeals, or Second Appeals,
- issue binding limitation rulings, delay-condonation orders, or legal advice, or
- request passwords, OTPs, PINs, API keys, file uploads, Aadhaar/PAN, or live RTI file/diary numbers.

## Architecture Notes

### Module Layout
| File | Responsibility |
| --- | --- |
| `src/learn/routes/rti-response-delay-first-appeal-timeline-calculator.js` | Conflict-free auto-discovered `/learn` route entry. |
| `src/features/rtiResponseDelayTimelineCalculator/schema.js` | Workflow stages, transition matrix, 6 RBAC roles, statutory clock types, uncertainty states, ambiguity categories, strict UTC ISO date validation, official `.gov.in`/`.nic.in` URL checks, and config/record/report validators. |
| `src/features/rtiResponseDelayTimelineCalculator/privacy.js` | Reuses `redactPersonalData`, `redactSecrets`, `stripUrlForSharing` (`src/utils/dataMinimization.js`) and `safeHttpUrl`, `sanitizePlainText` (`src/utils/safeContent.js`); blocks credential prompts and disallowed upload keys; redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN, bank/IFSC/UPI/card, live RTI refs, and labeled names; CWE-1236 CSV neutralization. |
| `src/features/rtiResponseDelayTimelineCalculator/catalog.js` | Metadata, authority hierarchy, 8 jurisdiction profiles (including `[CONFLICT]`, `[OUTDATED]`, `[INCOMPLETE]`, and `[UNAVAILABLE]`/`[DEMO]` cases), 13 official HTTPS sources, 4 `illustrative_demo` scenarios, 4 governance review records, guidance-vs-decision matrix, cross-links, and glossary. |
| `src/features/rtiResponseDelayTimelineCalculator/engine.js` | Pure UTC-safe RTI timeline calculator (Sections 5(2), 6(3), 7(1), 7(2), 7(3)(a), 11, 19(1), 19(3), 19(6)), freshness auto-downgrading, RBAC/Separation of Duties, ambiguity hold/resolution, version diffs, non-destructive rollback drafts, bounded config updates, redacted `.txt`/`.json` exports, CWE-1236-safe CSV audit export, and local unsent correction drafts. |
| `src/features/rtiResponseDelayTimelineCalculator/storage.js` | Consent-gated versioned `localStorage` (`chs.rti_response_delay_timeline_calculator.v1`), zero writes prior to explicit opt-in, pre-save redaction, schema validation, corrupt-payload recovery, and SSR/memory fallback. |
| `src/features/rtiResponseDelayTimelineCalculator/translations.js` | Plain-language English (`en`) and Hindi (`hi`) UI copy. |
| `src/features/rtiResponseDelayTimelineCalculator/CalculatorPanels.jsx` | Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `TimelineCalculatorPanel`, `GovernanceWorkbenchPanel`, `VersionHistoryPanel`, `JurisdictionAndSourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`). |
| `src/features/rtiResponseDelayTimelineCalculator/RtiResponseDelayTimelineCalculator.jsx` | Main responsive page reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tab navigation, role switcher, EN/HI toggle, offline banner, print-compact mode, consent controls, and live announcements. |
| `src/features/rtiResponseDelayTimelineCalculator/workspace.css` | Mobile-first responsive CSS, non-color-only badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`. |

### Governance Workflow State Machine
```mermaid
flowchart LR
  draft_rule["Draft Rule Entry"] --> statutory_verification["Statutory Verification"]
  statutory_verification --> provenance_review["Official Provenance Review"]
  provenance_review --> ready_to_publish["Ready to Publish"]
  ready_to_publish --> published_informational["Published (Informational)"]
  statutory_verification --> ambiguity_review["Ambiguity Review Hold"]
  provenance_review --> ambiguity_review
  ready_to_publish --> ambiguity_review
  published_informational --> ambiguity_review
  ambiguity_review --> statutory_verification
  ambiguity_review --> provenance_review
  ambiguity_review --> ready_to_publish
  statutory_verification --> changes_requested["Changes Requested"]
  provenance_review --> changes_requested
  ready_to_publish --> changes_requested
  ambiguity_review --> changes_requested
  changes_requested --> draft_rule
  changes_requested --> statutory_verification
  published_informational --> superseded["Superseded Version"]
```

### Roles & Authority Relationships
- **Civic Authority Hierarchy (RTI Act, 2005):** Applicant → APIO (Sec 5(2), +5 days forwarding) → CPIO/SPIO (Sec 5(1)/6(3)/7(1)/7(3)/11) → FAA (Sec 19(1)/19(6), 30–45 days disposal & condonation discretion) → CIC/SIC (Sec 18/19(3)/20).
- **Editorial Governance Roles (Masked Handles + Separation of Duties):**
  1. `rule_author` (`AUT-01`, L1) — Drafts and submits rules; **blocked from self-approving review gates**.
  2. `statutory_reviewer` (`REV-STAT-02`, L2) — Approves `statutory_gate`.
  3. `provenance_reviewer` (`REV-PROV-03`, L2) — Approves `provenance_gate`.
  4. `ambiguity_reviewer` (`REV-AMB-04`, L3) — Resolves ambiguities raised by other roles (cannot close own ambiguity).
  5. `a11y_privacy_reviewer` (`REV-A11Y-05`, L4) — Approves `privacy_a11y_gate`.
  6. `publishing_steward` (`PUB-06`, L5) — Publishes once all 3 gates pass and 0 ambiguities remain open; updates bounded jurisdiction config; creates non-destructive rollback drafts.

### Privacy-by-Design Guarantees
- Local browser computation only — zero network/API transmission and zero file uploads.
- Zero `localStorage` writes until explicit opt-in consent; withdrawing consent immediately purges saved data.
- Pre-save and pre-export redaction of personal IDs, contact details, OTP/PIN/passwords, financial tokens, live RTI file/diary references, and labeled personal/officer names.
- Credential-request prompts blocked in local correction report drafts.
- CWE-1236 spreadsheet formula neutralization in exported audit CSVs.

## Configuration Guidance
1. Open **4. Config & Sources** while active role is **Publisher (`PUB-06`)**.
2. Adjust bounded jurisdiction settings (validated by `validateJurisdictionConfig()`):
   - `maxFreshnessDays`: integer `30–365` (verified entries older than this threshold auto-downgrade to `[OUTDATED]`).
   - `standardResponseDays`: integer `1–60` (default `30`).
   - `firstAppealWindowDays`: integer `15–90` (default `30`).
   - `firstAppealDisposalMaxDays`: integer `30–90` (default `45`).
3. Every official source in `catalog.js` must use HTTPS on a `.gov.in` or `.nic.in` host and include `sourceDate`, `lastVerifiedAt`, `ruleVersion`, `geography`, `freshnessState`, and `dataKind`.
4. Never fabricate state-specific fees or holiday lists — flag gaps `[INCOMPLETE]`, disagreements `[CONFLICT]`, unreachable links `[UNAVAILABLE]`, and demo entries `[DEMO]`.

## Official Sources Reviewed (`2026-12-29`)
- `https://cic.gov.in/sites/default/files/RTI-Act_English.pdf` — RTI Act, 2005 (Official Text)
- `https://dopt.gov.in/` — Department of Personnel and Training (DoPT)
- `https://rtionline.gov.in/` — Central RTI Online Portal
- `https://dsscic.nic.in/online-appeal-application/onlineappealapplication` — CIC Online Second Appeal / Complaint Portal
- `https://www.indiacode.nic.in/` — India Code
- `https://sic.maharashtra.gov.in/` — Maharashtra State Information Commission
- `https://www.kic.gov.in/` — Karnataka Information Commission
- `https://upsic.up.gov.in/` — Uttar Pradesh State Information Commission (`[CONFLICT]`)
- `https://tnsic.gov.in/` — Tamil Nadu State Information Commission
- `https://rtionline.delhi.gov.in/` — NCT of Delhi RTI Online Portal (auto-flagged `[OUTDATED]` >180d)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory (`[INCOMPLETE]`)
- `https://nalsa.gov.in/` — National Legal Services Authority (NALSA)
- `https://bbmp.gov.in/` — Illustrative Municipal Corporation Portal (`[UNAVAILABLE]` / `[DEMO]`)

## Automated & Manual Verification Steps

### Automated Commands
```bash
npx vitest run src/features/rtiResponseDelayTimelineCalculator src/learn/LearnRoutes.test.jsx
npx eslint src/features/rtiResponseDelayTimelineCalculator src/learn/routes/rti-response-delay-first-appeal-timeline-calculator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rtiResponseDelayTimelineCalculator src/learn/routes/rti-response-delay-first-appeal-timeline-calculator.js
npm run build
```

### Manual Verification Checklist
1. Visit `/learn/rti-response-delay-first-appeal-timeline-calculator` and confirm the scope boundary banner clearly distinguishes informational guidance from official decisions/submissions.
2. Click each of the 4 demo presets (deemed refusal, Section 7(3)(a) fee pause/resume, Section 6(3) unknown transfer receipt `[AMBIGUOUS]`, and 48-hour life/liberty) and verify KPI cards, milestones, caveats, and provenance metadata update cleanly.
3. Enter an invalid chronology (e.g., fee payment before intimation, evaluation before receipt) and confirm accessible validation alerts render without crashing.
4. Confirm `[VERIFIED]`, `[OUTDATED]`, `[CONFLICT]`, `[INCOMPLETE]`, `[UNAVAILABLE]`, `[AMBIGUOUS]`, and `[DEMO]` badges are clear without relying on color alone.
5. In **2. Governance & Review**, switch roles (`AUT-01` vs. `REV-STAT-02` vs. `REV-AMB-04` vs. `PUB-06`) to verify Separation of Duties blocks self-approval and blocks publishing while gates are pending or ambiguities are open.
6. In **3. Version History**, inspect field-level diffs, open a non-destructive rollback draft as `PUB-06`, and export the CWE-1236-safe CSV audit log.
7. In **4. Config & Sources**, test bounded validation rejections (e.g., `maxFreshnessDays: 10`), filter sources, and test the empty state action button.
8. In **5. Report Correction**, confirm non-`.gov.in` URLs, credential prompts, and sensitive personal data are blocked.
9. Toggle opt-in local storage consent, verify persistence across reload, then click **Withdraw consent & purge saved data** and confirm `localStorage` is cleared.
10. Verify keyboard tab navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), Hindi toggle, mobile viewport layout, and print-compact preview.
