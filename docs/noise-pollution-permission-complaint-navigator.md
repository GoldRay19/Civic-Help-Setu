# Noise Pollution Permission and Time-Window Complaint Navigator (`#7317`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/noise-pollution-permission-complaint-navigator`
  - Registry file: [`src/learn/routes/noise-pollution-permission-complaint-navigator.js`](../src/learn/routes/noise-pollution-permission-complaint-navigator.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` without editing `src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`, keeping the PR conflict-free and leaving existing `#3144` (`/learn/noise-permission-time-window-guide`) and `#6117` (`/noise-pollution-workspace`) tools untouched.
- **Feature directory:** [`src/features/noisePollutionComplaintNavigator/`](../src/features/noisePollutionComplaintNavigator/)
  - `catalog.js` — Central Noise Pollution (Regulation and Control) Rules, 2000 & Amendment Rules, 2017 (S.O. 2555(E), Rule 3(5) silence-zone notification proviso) metadata, four authority tiers (`central`, `state`, `district`, `local_body`), four noise/event pathways (`loudspeaker_pa`, `construction_work`, `recurring_commercial_industrial`, `permission_check`), four ambient zones, eight jurisdiction profiles (`IN`, `MH`, `GA`, `KA`, `TN`, `DL` `[OUTDATED]`, `UP` `[CONFLICT]`, `OTHER` `[INCOMPLETE]`), verified official `.gov.in` / `.nic.in` sources, `illustrative_demo` edge-case records, adaptive checklists, escalation ladder, status decoder, and glossary.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys and redacts personal identifiers, financial strings, secrets, GPS coordinates, live complaint/FIR references, and labeled names.
  - `schema.js` — Strict validators for ISO dates, 24-hour local clock times (including `24:00` end), HTTPS `.gov.in` / `.nic.in` official URLs, source records, time-window inputs, and correction reports.
  - `engine.js` — Pure deterministic functions for 180-day freshness checks, day/night/midnight time-window classification, Rule 5(3) non-universalisation notices, 2017 silence-zone proviso warnings, jurisdiction-aware routing, public/private boundary dB(A) calculation, adaptive checklists, non-binding follow-up prompts, source filtering/health summaries, redacted `.txt`/`.json` exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_noise_pollution_complaint_navigator_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click purge on withdrawal, and in-memory fallback when browser storage is blocked.
  - `NavigatorPanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `TimeWindowCheckPanel`, `EvidenceChecklistPanel`, `FollowUpTrackerPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `NoisePollutionComplaintNavigator.jsx` — Main responsive, keyboard-accessible workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` rules.

## Assumptions & Explicit Non-Claims
- **No universalised local rules:** Central Rules 2000/2017 provide baseline standards only. State notifications, municipal construction orders, permission fees, and advance filing deadlines vary locally and are never invented or hardcoded when not verified.
- **Rule 5(3) festival relaxation (22:00–24:00):** A State Government may notify up to 15 days per calendar year. This tool never assumes any specific date is exempt without a current-year State order, and never treats a general festival notice as an individual venue permission.
- **Silence zones (2017 Amendment, S.O. 2555(E)):** Proximity to a hospital, educational institution, or court does not automatically make an area a silence zone; formal State Government notification is required under Rule 3(5) proviso.
- **No live integration:** This tool does not check live permit status, submit complaints, measure calibrated decibels, or imply government affiliation.
- **Independent resource:** Outcomes depend strictly on official authorities and applicable law.

## Source Maintenance & Update Process
1. **Required fields:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` (`id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, `lastVerifiedAt` ISO date, `geography`, `ruleVersion`, `tier`, `freshnessState`, and `dataKind`).
2. **Freshness threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from the reference date to `[OUTDATED]`.
3. **Handling missing, conflicting, or unavailable data:**
   - Missing State/local fees or deadlines → mark `incomplete` (`[INCOMPLETE]`) and instruct users to verify with the issuing office.
   - Conflicting circulars → mark `conflicting` (`[CONFLICT]`); never average or guess cutoffs.
   - Unreachable schedules → mark `unavailable` (`[UNAVAILABLE]`).
   - Sample edge-case records → mark `dataKind: 'illustrative_demo'` (`[ILLUSTRATIVE]`).
4. **Correction workflow:** Users can generate a local, unsent JSON correction draft in tab **7. Report Correction** (PII is blocked before draft generation) and submit verified updates via a GitHub issue or PR updating `src/features/noisePollutionComplaintNavigator/catalog.js`.
5. **Updating verified sources:** Check the live HTTPS `.gov.in` / `.nic.in` page, update `ruleVersion` and `lastVerifiedAt`, and re-run the test, lint, security, and build commands below.

## Privacy Guarantees
- Zero file uploads (audio, video, photos, attachments rejected and stripped by `DISALLOWED_UPLOAD_KEYS`).
- Zero network transmission or server logging; all logic executes locally in the browser.
- Consent-gated `localStorage` with automatic pre-save redaction and one-click withdrawal purge.

## Verification Commands
```bash
npx vitest run src/features/noisePollutionComplaintNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/noisePollutionComplaintNavigator src/learn/routes/noise-pollution-permission-complaint-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/noisePollutionComplaintNavigator src/learn/routes/noise-pollution-permission-complaint-navigator.js
npm run build
```
