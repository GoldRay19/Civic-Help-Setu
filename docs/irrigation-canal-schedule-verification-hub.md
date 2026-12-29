# Irrigation Canal Schedule and Water-Release Notice Verification Hub (Issue #7492)

**Route:** `/learn/irrigation-canal-schedule-verification-hub`  
**Registration:** Auto-discovered via `src/learn/routes/irrigation-canal-schedule-verification-hub.js` (zero edits to `src/App.jsx` or any shared files).

## Objective & Scope

Brings complex canal irrigation scheduling and water-release notice verification into a clear, traceable, 5-stage citizen workflow covering:

- **Configurable jurisdiction variation** across 6 state frameworks (Maharashtra MMISF, Punjab Warabandi, Uttar Pradesh Osrabandi, Karnataka ICC, Tamil Nadu WRD sluice release orders, Rajasthan IGNP Barabandi) plus an explicit **Other State / UT (Unverified Fallback)** that refuses to present unmapped rules as confirmed facts.
- **5-tier authority mapping** from Central Water Commission / Ministry of Jal Shakti down to Executive Divisions and Water Users Associations (WUAs), plus a 4-step escalation ladder.
- **Official source provenance & freshness tracking** across all 6 verification states:
  - `verified_current` (≤ 14 days, HTTPS `.gov.in`/`.nic.in`, no conflict)
  - `aging_review_due` (15–30 days)
  - `stale_needs_reverification` (> 30 days or past schedule window grace period)
  - `conflicting_notices` (side-by-side comparison without auto-picking a winner)
  - `superseded` (traceable replacement chain linking v1 → v2)
  - `unavailable_record` (dates and discharge explicitly withheld as unavailable)
- **Strict data separation & PII minimization:** Unverified community observations are stored under a separate key, rendered in a dedicated amber tab, never merged into official notice counts, and forcibly pinned to `isOfficialFact: false` on write and read. Free-text inputs automatically redact Aadhaar, PAN, IFSC, phone numbers, emails, GPS coordinates, parcel/khasra/survey IDs, and labeled names.

## Distinctness from Existing Irrigation Modules

- `src/pages/IrrigationCanalWorkspace.jsx` (`#4343`) — rotation schedule & tail-end water-access grievance preparation workspace with sanitized file attachment indexing and moderation workflow.
- `src/features/irrigationCommandAreaExplorer/` (`#5610`) — command-area boundary map layer (`1:25k`/`1:50k`) and beneficiary notice reconciliation explorer.
- **This module (`irrigationCanalScheduleVerificationHub`, `#7492`)** — lightweight, zero-login **schedule & water-release notice verification hub** focused on cross-checking active release notices, superseding notice chains, conflicting divisional bulletins, freshness thresholds, and segregated field observations.

## Module Structure (15 Self-Contained Files)

- `src/learn/routes/irrigation-canal-schedule-verification-hub.js` — auto-discovered Learn route descriptor.
- `src/features/irrigationCanalScheduleVerificationHub/`
  - `schema.js` — freshness thresholds (`14` aging / `30` stale / `7` expiry grace days), enums, verification state metadata, ISO date helpers, and draft validators.
  - `privacy.js` — allowlisted HTTPS `.gov.in`/`.nic.in` URL validator, safe `tel:` validator, PII/GPS/parcel/name redaction, control-character scrubbing, and CWE-1236 CSV formula neutralization.
  - `catalog.js` — 5 authority tiers, 6 states + `OTHER` fallback, 8 illustrative canal systems (masked codes), 11 official reference notices covering all 6 verification states, 10 official sources, 9 checklist items, 5 workflow stages, 4-step escalation ladder, emergency contacts (`112`, `1800-180-1551`), and glossary.
  - `engine.js` — pure deterministic verification evaluator, source-health auditor, conflict-pair diff builder, jurisdiction fallback resolver, segregated community/correction/note builders, and CSV/JSON exporters.
  - `storage.js` — local-only persistence with SSR in-memory fallback, corruption recovery, and 3 separate keys (`chs:icsvh:workspace-state:v1`, `chs:icsvh:community-unverified:v1`, `chs:icsvh:correction-drafts:v1`).
  - `translations.js` — English (`en`) and Hindi (`hi`) UI copy with unofficial-translation disclosure.
  - `HubPanels.jsx` & `IrrigationCanalScheduleVerificationHub.jsx` — accessible 6-tab responsive workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — scoped `.icsvh-*` styles with visible focus rings, ≥ 44px touch targets, responsive breakpoints, `prefers-reduced-motion`, and print rules.
  - `privacyAndSchema.test.js`, `engine.test.js`, `IrrigationCanalScheduleVerificationHub.test.jsx`, `IrrigationCanalScheduleVerificationHub.ssr.test.jsx` — unit, engine, UI/a11y, and SSR tests.
- `docs/irrigation-canal-schedule-verification-hub.md` — this guide.

## Known Limitations

- No live API or SCADA reservoir telemetry connection; all canal schedules and codes are illustrative samples using masked references (`MH-MLC-***14`, etc.).
- Local-only persistence: correction drafts and community observations remain in browser storage and are not submitted to any government department.

## Manual Verification Instructions

1. Start the dev server (`npm run dev`) and navigate to `/learn/irrigation-canal-schedule-verification-hub`.
2. **Verify Workflow tab:** Confirm the unofficial verification disclaimer and 5-stage workflow appear. Switch State to `Other State / UT (Unverified Fallback)` and confirm the unverified jurisdiction warning appears. Switch back to `Maharashtra` and pick `Kukadi Left Bank Canal` to confirm the active conflict alert renders.
3. **Notices & Conflicts tab:** Confirm side-by-side comparison shows `1100 cusecs vs 650 cusecs`. Enter a nonexistent search term to verify the empty state and `Reset Filters` button restore all notices.
4. **Checklist & Export tab:** Tick checklist items to confirm progress updates, enter `Owner: Test 9876543210` in the reminder box to confirm `[REDACTED-NAME]` and `[REDACTED-PHONE]` auto-redaction, toggle `Compact print layout`, and open both CSV and JSON export previews.
5. **Sources & Freshness tab:** Confirm all 6 statuses render with text + symbol badges. Submit `https://example.com/fake` to verify rejection, then submit `https://wrd.maharashtra.gov.in/...` to verify local draft creation.
6. **Community Reports (Unverified) tab:** Submit an observation containing a phone number; confirm `[REDACTED-PHONE]` appears, `Official fact: No` displays, and the top `Official Reference Notices` counter stays unchanged while `Unverified Community Reports (Separate)` increments to `1`.
7. **Accessibility, i18n & Reset:** Navigate tabs with `ArrowRight`/`ArrowLeft`/`Home`/`End`, switch Language between `English` and `हिन्दी`, check `112` uses `tel:112`, and click `Clear Local Data` to confirm everything resets cleanly.
