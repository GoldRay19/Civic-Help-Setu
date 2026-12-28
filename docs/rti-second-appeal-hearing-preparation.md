# RTI Information Commission Second Appeal and Hearing Preparation (`#6948`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/rti-second-appeal-hearing-preparation`
  - Registry file: [`src/learn/routes/rti-second-appeal-hearing-preparation.js`](../src/learn/routes/rti-second-appeal-hearing-preparation.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), preventing merge conflicts.
- **Feature directory:** [`src/features/rtiSecondAppealHearingPrep/`](../src/features/rtiSecondAppealHearingPrep/)
  - `catalog.js` — Central/CIC and State/UT jurisdiction profiles (Central CIC, Maharashtra SIC, Karnataka KIC, Uttar Pradesh UPSIC `[CONFLICT]`, Bihar BSIC, Tamil Nadu TNSIC, West Bengal WBIC, NCT of Delhi UT→CIC `[OUTDATED]`, Other State/UT `[INCOMPLETE]`), four-tier public authority routing (`central`, `state`, `district`, `local_body`), filing pathways (`Section 19(3)`, `Section 18`, First Appeal prerequisite, non-compliance), hearing modes (video conferencing / NIC studio, in-person, written submission), official HTTPS `.gov.in` / `.nic.in` sources, `illustrative_demo` edge-case records, adaptive document checklists, process stages, status decoder, safe escalation ladder, correction types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys and detects/redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, bank/IFSC/UPI/card details, live CIC/SIC/RTI file/diary numbers, and labeled personal/officer names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source records, and correction reports.
  - `engine.js` — Pure logic for 180-day freshness evaluation, Central/UT vs. State Commission routing, non-binding 90-day Section 19(3) calendar reference estimation, adaptive document bundle checklists, hearing readiness tracking, ordered escalation steps, source filtering & health summary, redacted `.txt`/`.json` export builders, and local correction report draft generation.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_rti_second_appeal_hearing_prep_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, full purge on consent withdrawal, and in-memory fallback.
  - `PreparationPanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `DocumentPrepPanel`, `HearingPrepPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `RtiSecondAppealHearingPrep.jsx` — Main responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` styling.

## Data Flow
1. **Static Local Catalog:** All jurisdiction profiles, tiers, pathways, official sources, checklists, hearing tips, process stages, status meanings, and glossary entries load locally from `catalog.js` with zero network/API requests.
2. **Decision Points (Client-Side Only):** The resident selects jurisdiction, public authority tier (`central`, `state`, `district`, `local_body`), current filing pathway, and hearing mode. `resolveAppealPathway()` computes the competent Commission (including Central-authority and Union-Territory → CIC routing rules), surfaces explicit uncertainty notices, and displays point-of-use provenance (`authority`, `sourceUrl`, `lastVerifiedAt`, `geography`, `ruleVersion`).
3. **Non-Binding 90-Day Reference Estimator:** Optional calendar-day calculation from an FAA order receipt date or 45-day deemed-refusal date under Section 19(3) of the RTI Act, 2005. Explicitly labeled non-binding and flags condonation-of-delay considerations when past 90 calendar days.
4. **Adaptive Document Bundle & Consent-Gated Storage:** Checklists adapt to the selected pathway and hearing mode. Zero data is written to `localStorage` until the resident explicitly opts in. Before saving or exporting (`.txt`/`.json`), `redactDraftObject()` / `redactGuideText()` strip disallowed upload keys and redact sensitive values.
5. **Offline & UI States:** Listens to `online`/`offline` events to show an accessible `[OFFLINE]` notice while keeping all local guidance usable. Supports `ready`, `loading`, `empty`, and `error` states via `AsyncStatePanel`.
6. **Zero Data Transmission:** Nothing leaves the browser. Official links open external `.gov.in` / `.nic.in` sites directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. **Handling Incomplete, Conflicting, Unavailable, or Outdated Data:**
   - Do **not** fabricate state-specific fees, affidavit wording, copy counts, or VC studio lists.
   - Mark missing coverage as `incomplete` (`[INCOMPLETE]`).
   - Mark rule/FAQ disagreements as `conflicting` (`[CONFLICT]`).
   - Mark unreachable local-body portals as `unavailable` (`[UNAVAILABLE]`).
   - Tag illustrative edge-case notes with `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live HTTPS `.gov.in` / `.nic.in` URL and current Gazette notification, update `ruleVersion` and `lastVerifiedAt`, and re-run the verification suite.

## Correction Reporting Workflow
1. Open the **7. Report Correction** tab, choose an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter geography, an optional official HTTPS `.gov.in` / `.nic.in` URL, and a concise plain-language summary (≥15 characters, no personal data).
2. `buildCorrectionReportDraft()` validates inputs, blocks sensitive strings without echoing them back, and generates a **local, unsent JSON draft**.
3. Contributors submit verified corrections as a GitHub issue or pull request updating `src/features/rtiSecondAppealHearingPrep/catalog.js`.

## Privacy Guarantees & Scope Limits
- **No file uploads** accepted anywhere in the workflow.
- **Data minimization:** Warns against entering Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, bank/IFSC/UPI/card details, live CIC/SIC/RTI file/diary numbers, or personal/officer names.
- **Consent-gated storage:** Zero `localStorage` writes without explicit opt-in; one-click withdrawal purges saved state.
- **Scope boundary:** Information and navigation aid only — NOT a government service, RTI filing portal, legal advice/determination, emergency dispatch system, or guarantee of outcome.

## Official Sources Reviewed (`2026-12-28`)
- `https://cic.gov.in/` — Central Information Commission
- `https://dsscic.nic.in/online-appeal-application/onlineappealapplication` — CIC Online Second Appeal / Complaint Portal
- `https://cic.gov.in/sites/default/files/RTI-Act_English.pdf` — RTI Act, 2005 (Official Text)
- `https://dopt.gov.in/` — DoPT (RTI Nodal Ministry)
- `https://rtionline.gov.in/` — Central RTI Online Portal
- `https://www.indiacode.nic.in/` — India Code
- `https://sic.maharashtra.gov.in/` — Maharashtra State Information Commission
- `https://www.kic.gov.in/` — Karnataka Information Commission
- `https://upsic.up.gov.in/` — Uttar Pradesh State Information Commission
- `https://sic.bihar.gov.in/` — Bihar State Information Commission
- `https://tnsic.gov.in/` — Tamil Nadu State Information Commission
- `https://wbic.gov.in/` — West Bengal Information Commission
- `https://rtionline.delhi.gov.in/` — NCT of Delhi RTI Online Portal (flagged `[OUTDATED]` >180 days)
- `https://nalsa.gov.in/` — National Legal Services Authority (NALSA)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory

## Verification Commands
```bash
npx vitest run src/features/rtiSecondAppealHearingPrep src/learn/LearnRoutes.test.jsx
npx eslint src/features/rtiSecondAppealHearingPrep src/learn/routes/rti-second-appeal-hearing-preparation.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/rtiSecondAppealHearingPrep src/learn/routes/rti-second-appeal-hearing-preparation.js
npm run build
```
