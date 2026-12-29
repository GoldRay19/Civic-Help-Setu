# Fire Safety Certificate Verification and Building Complaint Navigator (`#7324`)

## Route & Zero-Conflict Architecture
- **Auto-discovered route:** `/learn/fire-safety-certificate-verification-building-complaint-navigator`
  - Registry file: [`src/learn/routes/fire-safety-certificate-verification-building-complaint-navigator.js`](../src/learn/routes/fire-safety-certificate-verification-building-complaint-navigator.js)
  - Automatically picked up by `src/learn/LearnRoutes.jsx`. Leaves all shared files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`, `src/data/fireSafetyComplianceData.js`, and existing fire-safety learn routes `#6960` / `public-building-fire-noc-explorer`) untouched to avoid merge conflicts.
- **Feature directory:** [`src/features/fireSafetyBuildingComplaintNavigator/`](../src/features/fireSafetyBuildingComplaintNavigator/)
  - `catalog.js` — Official `.gov.in` / `.nic.in` source registry, 8 jurisdiction profiles (including `incomplete`, `conflicting`, and `unavailable` cases), NBC 2016 Part 4 occupancy types, building height bands, renewal/inspection pathway stages, hazard observation categories, evidence checklists, 4-level escalation ladder, glossary, and `illustrative_demo` edge-case examples.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) interface strings.
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, `stripUrlForSharing` (`src/utils/dataMinimization.js`) and `sanitizePlainText`, `safeHttpUrl` (`src/utils/safeContent.js`); adds fire NOC/FSC serial, ticket ID, flat/unit, OTP, IFSC, UPI, and card redaction plus upload-key stripping and non-defamatory "unsafe" wording detection.
  - `schema.js` — Strict ISO date validation, clean HTTPS `.gov.in`/`.nic.in` URL validation (no HTTP, credentials, query tokens, fragments, or third-party hosts), source provenance validator, and source-update input validator.
  - `engine.js` — Pure workflow logic: `evaluateFreshness`, `evaluateEmergencyTriage`, `resolveApplicabilityAndPathway`, `buildEvidenceChecklist`, `validateObservationInput`, `filterSourcesAndHealth`, `buildSourceUpdateDraft`, and `buildExportSummary`.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs_fire_safety_building_complaint_navigator_v1`) with pre-save redaction, upload-key stripping, one-click purge, and in-memory fallback.
  - `NavigatorPanels.jsx` — Accessible, modular UI sections reusing `OfficialSourceLink` and `ProvenanceStrip`.
  - `FireSafetyBuildingComplaintNavigator.jsx` — Main reusable component wrapping `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive styles (`fsbn-` prefix), non-color-only badges, `:focus-visible`, ≥44px touch targets, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Explicit Safeguards
1. **Independent platform:** Civic Help Setu is not affiliated with any government fire service, does not guarantee outcomes, and never declares a building **safe** or **unsafe**.
2. **Emergency priority:** An active-danger triage check appears at the top of the workspace directing users to dial **101** or **112** immediately before continuing any checklist.
3. **No live portal integration:** `liveIntegration` is strictly `false`. Observed statuses reflect user-entered notes only — never live government queries.
4. **No invented fees or deadlines:** Where state fee schedules or timelines are not published verbatim in verified repository records, the navigator explicitly sets the value to `null` and explains that users must check the linked official portal or District Fire Office.
5. **Privacy & data minimization:** No file uploads are accepted. All draft storage is opt-in only, auto-redacted prior to write, and removable in one click.

## Official Source Governance & Update Process
Every entry in `OFFICIAL_SOURCES` must satisfy `validateSourceRecord()`:
- `authority` — Issuing government or statutory body
- `sourceUrl` — Clean HTTPS `.gov.in` or `.nic.in` URL (no query strings, fragments, or credentials)
- `lastVerifiedAt` — Valid `YYYY-MM-DD` calendar date (or `null` only for `unavailable` entries)
- `geography` — Exact scope (All India, State/UT, District, or Local Body)
- `ruleVersion` — Review-cycle version string
- `freshnessState` — `verified`, `outdated`, `incomplete`, `conflicting`, or `unavailable`
- `dataKind` — `official_reference` or `illustrative_demo`

### Freshness Threshold
- Records older than **180 days** from the reference date are automatically surfaced as `[OUTDATED]` until manually re-verified against the live portal.
- Repository reference records carrying `2026-01-10` to `2026-03-01` verification dates are honestly flagged `[OUTDATED]` against `2026-12-29` pending live human verification.

### Updating a Source or Rule
1. Use the **Update Source** tab to validate inputs and produce a `LOCAL_UNSENT_DRAFT` JSON snippet (auto-redacted).
2. Confirm the live HTTPS `.gov.in`/`.nic.in` URL, current circular/fee/timeline wording, and issuing authority.
3. Update `catalog.js`, bump `ruleVersion`, set `lastVerifiedAt` to the real review date, and re-run the verification commands below.

## Verification Commands
```bash
npx vitest run src/features/fireSafetyBuildingComplaintNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/fireSafetyBuildingComplaintNavigator src/learn/routes/fire-safety-certificate-verification-building-complaint-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/fireSafetyBuildingComplaintNavigator src/learn/routes/fire-safety-certificate-verification-building-complaint-navigator.js
npm run build
```
