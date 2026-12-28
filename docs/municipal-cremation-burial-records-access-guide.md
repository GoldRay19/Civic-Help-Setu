# Municipal Cremation Ground and Burial Service Records Access Guide (`#6967`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/municipal-cremation-burial-records-access-guide`
  - Registry file: [`src/learn/routes/municipal-cremation-burial-records-access-guide.js`](../src/learn/routes/municipal-cremation-burial-records-access-guide.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx`; leaves shared hot files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`) completely untouched for zero merge conflicts.
- **Feature directory:** [`src/features/cremationBurialRecordsAccessGuide/`](../src/features/cremationBurialRecordsAccessGuide/)
  - `catalog.js` — Central, state, district, and local-body tier rules; verified `official_reference` URLs; `illustrative_demo` records for `outdated`, `conflicting`, `unavailable`, and `incomplete` states; document checklist items; process stages; status explanations; escalation tiers; correction issue types; plain-language glossary.
  - `translations.js` — Plain-language UI strings (`en`, `hi`).
  - `privacy.js` — Reuses `detectCemeteryPII` & `redactCemeterySensitiveText` (`src/services/cemeteryNavigatorService.js`), `redactPersonalData` & `redactSecrets` (`src/utils/dataMinimization.js`), and `safeHttpUrl` & `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed uploads and flags/redacts credentials, bank/UPI/card details, Aadhaar/PAN, phone/email, deceased/kin details, cause of death, death-certificate IDs, and GPS coordinates.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` domains, source records, and correction reports.
  - `engine.js` — Pure domain logic for freshness checks (`>180` days), four-tier authority routing, tailored document checklists, stage provenance, escalation ladder, source filtering, data-health summaries, enquiry note validation, redacted `.txt`/`.json` summary builder, and correction-report draft builder.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_cremation_burial_records_access_guide_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, full purge on withdrawal, and in-memory fallback.
  - `GuidancePanels.jsx` — Modular accessible UI panels (`ProvenanceBox`, `DocumentPrepPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `RecordsAccessGuide.jsx` — Responsive, accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS with non-color-only badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Data Flow
1. **Static Catalogue Load:** All authority rules, sources, checklists, stages, status explanations, and escalation routes are bundled locally in `catalog.js` with zero backend/API requests.
2. **User Decision Points (Client-Side Only):** User selects State/UT, Managing Body, Record/Enquiry Type, and Register Age/Status. `resolveAuthorityPathway()` resolves the competent tier (`central`, `state`, `district`, `local_body`), separation notices (facility register vs. statutory Death Certificate vs. underlying land title), uncertainty flags, and point-of-use provenance metadata.
3. **Document Preparation & Notes (Local & Consent-Gated):** Users check off preparation items and enter optional non-personal questions. Nothing is written to browser storage unless the user explicitly checks the opt-in consent box. Before saving or exporting (`.txt`/`.json`), `redactDraftObject()` strips disallowed upload keys and redacts sensitive identifiers.
4. **Offline & State Handling:** Listens to browser `online`/`offline` events and renders accessible status banners. Supports `ready`, `loading`, `empty`, and `error` preview states via `AsyncStatePanel`.
5. **No Transmission:** Zero data leaves the browser. Official links open external `.gov.in` / `.nic.in` sites directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata per Source Record:** Every record in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with:
   - `authority` (issuing government/statutory body)
   - `sourceUrl` (valid HTTPS `.gov.in` / `.nic.in` URL — no HTTP, no third-party aggregators, no query tokens)
   - `lastVerifiedAt` (`YYYY-MM-DD`)
   - `geography` (exact national/state/district/local-body scope)
   - `ruleVersion` (version identifier tied to review cycle)
   - `freshnessState` (`verified`, `outdated`, `conflicting`, `unavailable`, or `incomplete`)
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically flags any record older than **180 days** from the reference date as `[OUTDATED]`.
3. **Handling Uncertainty:**
   - Do **not** guess local rules, fees, phone numbers, street addresses, or SLA deadlines.
   - Mark missing retention/fee/timeline rules as `incomplete` (`[INCOMPLETE]`).
   - Mark overlapping custody claims (e.g., municipal expansion vs. Gram Panchayat/Cantonment) as `conflicting` (`[CONFLICT]`).
   - Mark offline/undigitised/disconnected portals as `unavailable` (`[UNAVAILABLE]`).
   - Keep illustrative examples clearly tagged `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** When updating a source, verify the live HTTPS URL, bump `ruleVersion`, update `lastVerifiedAt` to the actual review date, and re-run `privacyAndSchema.test.js` and `engine.test.js`.

## Correction Reporting Workflow
1. Users open the **Report Correction** tab, select the issue category (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter geography, optional official HTTPS link, and a concise summary (minimum 15 chars, zero personal data).
2. `buildCorrectionReportDraft()` validates inputs and runs sensitive-data detection/redaction, producing a **local, unsent JSON draft** for user review.
3. Users/maintainers submit verified corrections via a GitHub issue or pull request against `src/features/cremationBurialRecordsAccessGuide/catalog.js` without including personal, deceased-person, or family identifiers.

## Privacy Guarantees & Scope Limits
- **No file uploads** accepted anywhere in the workflow.
- **Data minimization:** Explicit warnings instruct users not to enter deceased names, cause of death, next-of-kin names, phone numbers, emails, Aadhaar/PAN, death-certificate serial numbers, OTPs, passwords, bank/IFSC/UPI/card details, or exact grave GPS coordinates.
- **Consent-gated storage:** Zero writes to `localStorage` until explicit opt-in; one-click withdrawal purges stored data.
- **Scope boundary:** Information and navigation aid only — NOT a government service, legal determination, ownership/heirship verifier, emergency dispatch system, or guarantee of outcome.

## Official Sources Reviewed (`2026-12-28`)
- `https://crsorgi.gov.in/` — Civil Registration System (ORGI, MHA)
- `https://www.indiacode.nic.in/` — India Code (Legislative Dept.)
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory
- `https://services.india.gov.in/` — National Government Services Portal
- `https://pgportal.gov.in/` — CPGRAMS Public Grievance Portal
- `https://rtionline.gov.in/` — Central RTI Online Portal (DoPT)
- `https://cantt.gov.in/` — eChhawani / Cantonment Boards (DGDE, MoD)
- `https://waqf.gov.in/` — Central Waqf Council (MoMA)
- `https://mcdonline.nic.in/portal` — Municipal Corporation of Delhi
- `https://portal.mcgm.gov.in/` — Brihanmumbai Municipal Corporation (BMC/MCGM)
- `https://bbmp.gov.in/` — Bruhat Bengaluru Mahanagara Palike
- `https://panchayatiraj.up.nic.in/` — Panchayati Raj Dept., Uttar Pradesh
- `https://jansunwai.up.nic.in/` — Jansunwai / IGRS Uttar Pradesh
- `https://upbhulekh.gov.in/` — UP Bhulekh (Board of Revenue)

## Verification Commands
```bash
npx vitest run src/features/cremationBurialRecordsAccessGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/cremationBurialRecordsAccessGuide src/learn/routes/municipal-cremation-burial-records-access-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/cremationBurialRecordsAccessGuide src/learn/routes/municipal-cremation-burial-records-access-guide.js
npm run build
```
