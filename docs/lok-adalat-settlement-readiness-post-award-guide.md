# Lok Adalat Settlement Readiness and Post-Award Record Guide (`#6947`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/lok-adalat-settlement-readiness-post-award-guide`
  - Registry file: [`src/learn/routes/lok-adalat-settlement-readiness-post-award-guide.js`](../src/learn/routes/lok-adalat-settlement-readiness-post-award-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx` without modifying shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`), keeping the PR conflict-free.
- **Feature directory:** [`src/features/lokAdalatSettlementGuide/`](../src/features/lokAdalatSettlementGuide/)
  - `catalog.js` — Statutory Legal Services Authorities Act, 1987 (Chapter VI, Sections 19–22; Chapter VI-A Sections 22A–22E Permanent Lok Adalats) & Court Fees Act, 1870 (Section 16) catalog: four authority tiers (`central`, `state`, `district`, `local_body`), four pathways (`pre_litigation`, `pending_case`, `permanent_lok_adalat`, `post_award_record`), matter categories including the statutory bar for non-compoundable criminal offences, jurisdiction profiles (Central/NALSA, Maharashtra, Karnataka, Tamil Nadu, Kerala, NCT of Delhi `[OUTDATED]`, Uttar Pradesh `[CONFLICT]`, Other State/UT `[INCOMPLETE]`), official HTTPS `.gov.in` / `.nic.in` sources, `illustrative_demo` edge-case records (`[UNAVAILABLE]`, `[CONFLICT]`), adaptive document checklists, post-award record checklist, process stages, status decoder, safe escalation ladder, correction types, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys and detects/redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, bank account/IFSC/UPI/card details, CNR numbers, live case/award/docket/cheque references, and labeled personal/party/advocate names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source records, and correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, four-tier authority routing, statutory bar detection (Sec 19(5) proviso / Sec 22C(1)), Permanent Lok Adalat suitability checks, adaptive document and post-award checklists, non-binding post-award milestone estimates, source filtering & health summary, redacted `.txt`/`.json` export builders, and local correction report draft generation.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_lok_adalat_settlement_guide_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, full purge on consent withdrawal, and in-memory fallback.
  - `GuidePanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `DocumentPrepPanel`, `PostAwardRecordPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `LokAdalatSettlementGuide.jsx` — Main responsive, keyboard-accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` styling.

## Data Flow
1. **Static Local Catalog:** All jurisdiction profiles, authority tiers, statutory pathways, official sources, checklists, process stages, status meanings, escalation steps, and glossary entries load locally from `catalog.js` with zero network/API calls.
2. **Decision Points (Client-Side Only):** The resident chooses State/UT, authority tier (`central`, `state`, `district`, `local_body`), pathway (`pre_litigation`, `pending_case`, `permanent_lok_adalat`, `post_award_record`), and matter category. `resolveLokAdalatPathway()` returns the competent authority, surfaces statutory bars (non-compoundable criminal offences) and PLA mismatches, and displays point-of-use provenance (`authority`, `sourceUrl`, `lastVerifiedAt`, `geography`, `ruleVersion`).
3. **Post-Award Record Tracker & Non-Binding Milestones:** Optional award/signing date calculates non-binding follow-up prompts (+3 days certified copy application, +14 days eCourts disposal verification, +30 days court-fee refund certificate follow-up). Explicitly labeled non-binding — actual timelines come strictly from the signed Award and court registry.
4. **Adaptive Checklists & Consent-Gated Storage:** Checklists adapt to the selected pathway and matter category. Zero data is written to `localStorage` until the resident explicitly opts in. Before saving or exporting (`.txt`/`.json`), `redactDraftObject()` / `redactGuideText()` strip disallowed upload keys and redact sensitive strings.
5. **Offline & UI States:** Listens to `online`/`offline` browser events to display an accessible `[OFFLINE]` notice while keeping all local guidance usable. Supports `ready`, `loading`, `empty`, and `error` states via `AsyncStatePanel`.
6. **Zero Data Transmission:** Nothing leaves the browser. External official links open `.gov.in` / `.nic.in` sites directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt`, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind` (`official_reference` or `illustrative_demo`).
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. **Handling Incomplete, Conflicting, Unavailable, or Outdated Data:**
   - Do **not** fabricate state-specific refund voucher rules, sitting dates, or pecuniary limits.
   - Mark missing state/UT coverage as `incomplete` (`[INCOMPLETE]`).
   - Mark differing district vs. state procedures as `conflicting` (`[CONFLICT]`).
   - Mark unreachable local TLSC schedules as `unavailable` (`[UNAVAILABLE]`).
   - Tag illustrative edge-case notes with `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live HTTPS `.gov.in` / `.nic.in` URL and current notification/circular, update `ruleVersion` and `lastVerifiedAt`, and re-run the test, lint, security, and build checks.

## Correction Reporting Workflow
1. Open **7. Report Correction**, select an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter the affected geography, optional HTTPS `.gov.in` / `.nic.in` URL, and a concise summary (≥15 characters, no personal data).
2. `buildCorrectionReportDraft()` validates inputs, blocks sensitive strings without echoing them back, and generates a **local, unsent JSON draft**.
3. Contributors submit verified corrections as a GitHub issue or pull request updating `src/features/lokAdalatSettlementGuide/catalog.js`.

## Privacy Guarantees & Scope Limits
- **No file uploads** accepted anywhere in the workflow.
- **Data minimization:** Warns against entering Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, bank account/IFSC/UPI/card details, CNR numbers, live case/award/docket/cheque numbers, or party/advocate names.
- **Consent-gated storage:** Zero `localStorage` writes before explicit opt-in; one-click withdrawal purges saved state.
- **Scope boundary:** Information and navigation aid only — NOT a government service, Lok Adalat filing portal, legal advice/determination, emergency dispatch system, or guarantee of outcome.

## Official Sources Reviewed (`2026-12-28`)
- `https://nalsa.gov.in/` — National Legal Services Authority (NALSA)
- `https://nalsa.gov.in/directory/` — NALSA State & District Directory
- `https://nalsa.gov.in/legal-aid/` — NALSA Free Legal Aid (Section 12)
- `https://nalsa.gov.in/lsams/` — NALSA Legal Services Management System (LSAMS)
- `https://www.indiacode.nic.in/` — India Code (LSA Act 1987 & Court Fees Act 1870)
- `https://services.ecourts.gov.in/ecourtindia_v6/` — eCourts Services Portal
- `https://districts.ecourts.gov.in/` — eCourts District Court Directory
- `https://doj.gov.in/` — Department of Justice
- `https://legalservices.maharashtra.gov.in/` — Maharashtra SLSA
- `https://maharashtra.nalsa.gov.in/contact-us/` — Maharashtra Legal Services Contact Mirror
- `https://kslsa.kar.nic.in/` — Karnataka SLSA
- `https://karnataka.nalsa.gov.in/district-legal-services-authority/` — Karnataka DLSA Directory
- `https://tamilnadu.nalsa.gov.in/contact-us/` — Tamil Nadu SLSA Contacts
- `https://kerala.nalsa.gov.in/contact-us/` — Kerala SLSA Contacts
- `https://delhi.nalsa.gov.in/directory/` — Delhi SLSA Directory Mirror (flagged `[OUTDATED]` >180 days)
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory

## Verification Commands
```bash
npx vitest run src/features/lokAdalatSettlementGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/lokAdalatSettlementGuide src/learn/routes/lok-adalat-settlement-readiness-post-award-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/lokAdalatSettlementGuide src/learn/routes/lok-adalat-settlement-readiness-post-award-guide.js
npm run build
```
