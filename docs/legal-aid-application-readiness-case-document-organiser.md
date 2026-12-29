# Legal Aid Application Readiness and Case Document Organiser (`#7505`)

## Architecture Notes
- **Auto-discovered route:** `/learn/legal-aid-application-readiness-case-document-organiser`
  - Registry file: [`src/learn/routes/legal-aid-application-readiness-case-document-organiser.js`](../src/learn/routes/legal-aid-application-readiness-case-document-organiser.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')`. No shared hot files (`App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, or `src/locales/*.json`) are modified.
- **Feature directory:** [`src/features/legalAidApplicationOrganiser/`](../src/features/legalAidApplicationOrganiser/)
  - `catalog.js` — Local, versioned configuration catalog covering:
    - 4 statutory authority tiers (`central`, `state`, `district`, `local_body`) grounded in the Legal Services Authorities Act, 1987.
    - 4 user roles (`applicant`, `plv_helper`, `reviewer`, `official_authority`) and explicit `AUTHORITY_RELATIONSHIPS` enforcing the boundary between informational preparation, advisory reviewer triage, and official authority decisions.
    - 7 workflow stages (`stage-intake` → `stage-eligibility` → `stage-organiser` → `stage-ambiguity` → `stage-review` → `stage-handoff` → `stage-hygiene`).
    - Section 12 eligibility categories, legal matter types, metadata-only document slot templates, ambiguity categories/severities/resolution states, jurisdiction profiles (including `[OUTDATED]`, `[CONFLICT]`, and `[INCOMPLETE]` states), official HTTPS `.gov.in` / `.nic.in` sources (plus one `[UNAVAILABLE]` `illustrative_demo` edge case), catalog `GUIDANCE_VERSION_HISTORY`, correction issue types, and plain-language glossary.
  - `privacy.js` — Reuses shared `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`) and `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`). Blocks upload and credential keys (`file`, `files`, `attachment`, `upload`, `blob`, `dataUrl`, `base64`, `password`, `credential`, `otp`, `pin`, `token`, `apiKey`, `idProof`, `caseFile`, etc.) and redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/passwords, bank account/IFSC/UPI/card numbers, CNR/FIR/case/bail/appeal references, and labeled personal names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source records, jurisdiction profiles, workflow stages, role governance invariants (ensuring no non-authority role can issue official decisions or accept submissions), custom document slots, ambiguity entries, version history entries, and correction reports.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, authority routing, Section 12 pre-check, metadata-only document slot merging & readiness scoring, role-guarded ambiguity triage transitions, append-only local packet revision history, source filtering & health summary, privacy scanning, redacted `.txt`/`.json` packet exports, and local unsent correction report drafts.
  - `storage.js` — Consent-gated `localStorage` persistence (`chs_legal_aid_app_organiser_v1`). Writes zero bytes prior to explicit opt-in, strips disallowed keys and redacts sensitive fields before saving, purges completely on withdrawal/clear, and falls back to in-memory storage if `localStorage` is unavailable.
  - `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy.
  - `OrganiserPanels.jsx` — Accessible modular panels (`StatusBadge`, `ProvenanceBox`, `DocumentOrganiserPanel`, `AmbiguityReviewPanel`, `RolesAndAuthorityPanel`, `VersionHistoryPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `LegalAidApplicationOrganiser.jsx` — Main responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles, non-color-only text status badges, `:focus-visible` outlines, `prefers-reduced-motion`, ≥44px touch targets, and `@media print` rules.

## Workflow & Role Governance Model
1. **Applicant / Litigant:** Self-prepares metadata-only checklist and flags ambiguities. Cannot record reviewer notes or issue official decisions.
2. **Para-Legal Volunteer (PLV) / Community Helper:** Assisted intake and ambiguity flagging. Cannot collect credentials or approve eligibility.
3. **Reviewer / Duty Counsel (Advisory Triage):** Can record non-binding advisory notes and triage states (`open`, `needs_authority_confirmation`, `escalated_to_dlsa`, `resolved_informational`). Cannot grant or refuse legal aid.
4. **DLSA / TLSC / SLSA / NALSA Member Secretary (External Authority):** Sole body empowered under the Legal Services Authorities Act, 1987 to accept applications, verify original records, determine eligibility, and assign panel counsel.

## Data Flow & Privacy-by-Design
- **Zero credentials & zero uploads:** No `<input type="file">`, no `<input type="password">`, and explicit key-stripping + validation errors if upload/credential keys are passed programmatically.
- **Zero server transmission:** All rules and sources load statically from `catalog.js`. Exports and correction drafts are generated strictly client-side.
- **Explicit non-decision labeling:** Header badge, informational banner, provenance box, roles matrix, reviewer confirmation messages, and `.txt`/`.json` exports explicitly distinguish informational guidance from official decisions or submissions.

## Configuration Guidance
To update jurisdictions, official sources, or document templates:
1. **Adding/Updating Official Sources (`OFFICIAL_SOURCES` in `catalog.js`):**
   - Provide `id`, `title`, `authority`, HTTPS `.gov.in` / `.nic.in` `sourceUrl`, ISO `lastVerifiedAt` (`YYYY-MM-DD`), `geography`, `ruleVersion`, `tier`, `freshnessState` (`verified`, `outdated`, `conflicting`, `incomplete`, `unavailable`), and `dataKind` (`official_reference` or `illustrative_demo`).
   - Any `verified` record older than **180 days** from `ORGANISER_META.referenceDate` is automatically promoted to `[OUTDATED]`.
2. **Handling Uncertainty & Ambiguity:**
   - Do not fabricate state income ceilings, sitting dates, or circular details.
   - Mark missing states as `incomplete` (`[INCOMPLETE]`), conflicting district vs. state circulars as `conflicting` (`[CONFLICT]`), and unreachable local notices as `unavailable` (`[UNAVAILABLE]`).
   - Tag illustrative edge-case records with `dataKind: 'illustrative_demo'`.
3. **Recording Governance Changes:**
   - Append a new entry to `GUIDANCE_VERSION_HISTORY` with `id`, `version`, ISO `releasedAt`, `authorRole`, `changeType`, `summary`, `affectedJurisdictions`, and `officialSourceIds`.
   - Bump `ORGANISER_META.schemaVersion` and `ORGANISER_META.referenceDate`.
4. **Adding Document Slot Templates (`DOCUMENT_SLOT_TEMPLATES`):**
   - Set `appliesToCategories` (`'all'` or array of Section 12 IDs), `appliesToMatters` (`'all'` or array of matter IDs), `mandatory`, `issuingAuthority`, `copyType`, `privacyWarning`, and a valid `sourceId`.
5. **Running Verification After Config Edits:**
   - Run the Vitest suite (which validates every catalog record against `schema.js`), ESLint, security lint, and production build.

## Manual Verification Steps
1. Open `/learn/legal-aid-application-readiness-case-document-organiser` in a desktop and narrow mobile viewport.
2. Confirm a single `<h1>`, the prominent `[INFO ONLY]` non-decision banner, language toggle (`English` / `हिन्दी`), and active role selector appear cleanly with zero horizontal overflow.
3. Switch **State / UT Jurisdiction** to:
   - **NCT of Delhi (DSLSA)** → confirm `[OUTDATED]` badge and warning banner appear with source age >180 days.
   - **Uttar Pradesh (UPSLSA)** → confirm `[CONFLICT]` badge and conflicting circular warning appear.
   - **Other State / UT** → confirm `[INCOMPLETE]` badge and guidance to verify via NALSA directory appear.
4. Use keyboard arrows (`ArrowRight`, `ArrowLeft`, `Home`, `End`) on the tab bar to navigate across all 8 tabs.
5. In **2. Document Organiser**, confirm there are no file upload inputs, update a slot status to `Original/copy ready offline` and another to `Mismatch / discrepancy flagged`, verify readiness KPI updates, and add a custom metadata slot. Confirm entering an Aadhaar/phone number or password triggers a non-echoing validation error.
6. In **3. Ambiguity & Review**, flag an ambiguity item. Attempt to click a resolution button while in `Applicant` role → confirm role guard blocks it. Switch header **Active Role View** to `Reviewer / Duty Counsel (Advisory Triage)` → confirm advisory triage update succeeds with `(official decision effect: none)`.
7. In **4. Roles & Authority**, verify only `DLSA / TLSC / SLSA / NALSA Member Secretary` is marked `External Authority Only`.
8. In **5. Version History**, verify both catalog releases and your local revision log entries appear.
9. In **6. Official Sources**, test search/tier/freshness filters and verify all links open HTTPS `.gov.in` / `.nic.in` destinations in a new tab with `rel="noopener noreferrer"`.
10. Verify **Privacy & Consent-Gated Local Storage**: click Save before checking consent (confirm blocked), enter sensitive text in general notes (confirm warning), opt in and save, then click **Clear & Purge Local Data** (confirm cleared).
11. Print preview (`Ctrl/Cmd+P`) to verify navigation chrome hides cleanly.

## Automated Verification Commands
```bash
npx vitest run src/features/legalAidApplicationOrganiser src/learn/LearnRoutes.test.jsx
npx eslint src/features/legalAidApplicationOrganiser src/learn/routes/legal-aid-application-readiness-case-document-organiser.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/legalAidApplicationOrganiser src/learn/routes/legal-aid-application-readiness-case-document-organiser.js
npm run build
```
