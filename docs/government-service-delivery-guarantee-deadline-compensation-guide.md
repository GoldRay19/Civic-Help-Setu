# Government Service Delivery Guarantee Deadline and Compensation Guide (`#6949`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/government-service-delivery-guarantee-deadline-compensation-guide`
  - Registry file: [`src/learn/routes/government-service-delivery-guarantee-deadline-compensation-guide.js`](../src/learn/routes/government-service-delivery-guarantee-deadline-compensation-guide.js)
  - Automatically discovered by `src/learn/LearnRoutes.jsx`; leaves shared hot files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`) completely untouched to prevent merge conflicts.
- **Feature directory:** [`src/features/serviceDeliveryGuaranteeGuide/`](../src/features/serviceDeliveryGuaranteeGuide/)
  - `catalog.js` — Central, state, district, and local-body frameworks; state profiles (National/Central, Maharashtra, Karnataka, Bihar, Madhya Pradesh, Assam, Uttar Pradesh, Delhi NCT `[OUTDATED]`, and Other State/UT `[INCOMPLETE]`); verified HTTPS `.gov.in` / `.nic.in` sources; `illustrative_demo` edge-case records (`outdated`, `conflicting`, `unavailable`, `incomplete`); document checklist items; process stages; status explanations; correction issue types; plain-language glossary.
  - `translations.js` — Plain-language UI strings (`en`, `hi`).
  - `privacy.js` — Reuses `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing` (`src/utils/dataMinimization.js`) plus `safeHttpUrl` and `sanitizePlainText` (`src/utils/safeContent.js`). Blocks disallowed upload keys and detects/redacts OTPs, passwords, bank/IFSC/UPI/card details, Aadhaar/PAN, phone/email, live application/RTPS/RTS reference numbers, and personal/officer names.
  - `schema.js` — Strict validators for ISO dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs, source records, and correction reports.
  - `engine.js` — Pure logic for freshness checks (`>180` days), four-tier authority routing, enforceable vs. administrative distinction, non-binding calendar-day deadline estimator, tailored document checklists, stage provenance, ordered escalation ladder, source filtering, data-health summary, draft privacy validation, redacted `.txt`/`.json` export builder, and correction-report draft builder.
  - `storage.js` — Consent-gated `localStorage` draft storage (`chs_service_delivery_guarantee_guide_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, full purge on consent withdrawal, and in-memory fallback.
  - `GuidePanels.jsx` — Modular accessible panels (`ProvenanceBox`, `DocumentPrepPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `ServiceDeliveryGuaranteeGuide.jsx` — Responsive, accessible guided workflow reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS with non-color-only text badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Data Flow
1. **Static Catalogue Load:** All jurisdiction profiles, tiers, official sources, checklists, stages, status meanings, and glossary entries load locally from `catalog.js` with zero backend/API requests.
2. **User Decision Points (Client-Side Only):** The resident selects State/UT or Central framework, delivery tier (`central`, `state`, `district`, `local_body`), service category, and current application stage. `resolveAuthorityPathway()` resolves the competent authority, distinguishes administrative Citizen Charters from statutory RTPS/PSG Acts, highlights penalty vs. compensation nuances, surfaces uncertainty flags, and renders point-of-use provenance metadata (`authority`, `sourceUrl`, `lastVerifiedAt`, `geography`, `ruleVersion`).
3. **Non-Binding Deadline Helper:** Optional plain calendar-day calculation from a submission date and notified day count. Explicitly warns that working-day calendars, public holidays, deficiency pauses, and Gazette notifications govern actual legal deadlines.
4. **Document Preparation & Consent-Gated Local Storage:** Checklists adapt to the selected application stage. Nothing is written to browser storage until the resident checks the explicit opt-in consent box. Before saving or exporting (`.txt`/`.json`), `redactDraftObject()` / `redactGuideText()` strip upload keys and redact sensitive strings.
5. **Offline & UI States:** Listens to browser `online`/`offline` events to show an accessible offline notice while keeping local guidance functional. Includes `ready`, `loading`, `empty`, and `error` views via `AsyncStatePanel`.
6. **Zero Transmission:** No data leaves the browser. Official links open external `.gov.in` / `.nic.in` sites directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata per Source Record:** Every entry in `OFFICIAL_SOURCES` must pass `validateSourceRecord()` with:
   - `authority` (issuing government/statutory body)
   - `sourceUrl` (valid HTTPS `.gov.in` or `.nic.in` URL — no HTTP, no third-party aggregators)
   - `lastVerifiedAt` (`YYYY-MM-DD`)
   - `geography` (exact national, state, district, or local-body scope)
   - `ruleVersion` (version string tied to the review cycle)
   - `freshnessState` (`verified`, `outdated`, `conflicting`, `unavailable`, or `incomplete`)
   - `dataKind` (`official_reference` or `illustrative_demo`)
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically promotes any `verified` record older than **180 days** from `GUIDE_META.referenceDate` to `[OUTDATED]`.
3. **Handling Incomplete, Conflicting, Unavailable, or Outdated Data:**
   - Do **not** fabricate exact rupee compensation slabs, local fees, appeal windows, or SLA deadlines without citing the current official Gazette notification.
   - Mark missing details as `incomplete` (`[INCOMPLETE]`).
   - Mark disagreements (e.g., Citizen Charter web target vs. notified RTPS schedule) as `conflicting` (`[CONFLICT]`).
   - Mark unreachable/offline local-body portals as `unavailable` (`[UNAVAILABLE]`).
   - Tag illustrative edge-case records with `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live official HTTPS URL, review current Gazette amendments (e.g., on India Code or the state portal), bump `ruleVersion`, update `lastVerifiedAt` to the verification date, and re-run the feature tests.

## Correction Reporting Workflow
1. Users open the **Report Correction** tab, choose an issue type (`outdated_url`, `authority_change`, `rule_version`, `conflicting_guidance`, `accessibility_issue`, or `privacy_concern`), enter geography, an optional HTTPS `.gov.in`/`.nic.in` URL, and a concise summary (≥15 characters, zero personal data).
2. `buildCorrectionReportDraft()` validates fields, blocks sensitive strings without echoing them back, and generates a **local, unsent JSON draft**.
3. Maintainers/contributors submit verified corrections via GitHub issue or pull request against `src/features/serviceDeliveryGuaranteeGuide/catalog.js`.

## Privacy Guarantees & Scope Limits
- **No file uploads** accepted anywhere in the workflow.
- **Data minimization:** Warns residents not to enter Aadhaar/PAN, phone numbers, emails, live application/RTPS/RTS IDs, OTPs, passwords, bank/IFSC/UPI/card numbers, or personal/officer names.
- **Consent-gated storage:** Zero writes to `localStorage` without explicit opt-in; one-click withdrawal purges stored data.
- **Scope boundary:** Information and navigation aid only — NOT a government service, legal deadline determination, compensation approval tool, emergency dispatch system, or guarantee of outcome.

## Official Sources Reviewed (`2026-12-28`)
- `https://pgportal.gov.in/` — CPGRAMS (DARPG)
- `https://serviceonline.gov.in/` — ServicePlus (NIC, MeitY)
- `https://www.indiacode.nic.in/` — India Code (Legislative Dept.)
- `https://rtionline.gov.in/` — Central RTI Online Portal (DoPT)
- `https://aaplesarkar.mahaonline.gov.in/` — Maharashtra Aaple Sarkar RTS Portal
- `https://aaplesarkar.maharashtra.gov.in/` — Maharashtra State RTS Commission Portal
- `https://sakala.kar.nic.in/` — Karnataka Sakala Mission Portal
- `https://serviceonline.bihar.gov.in/` — Bihar ServicePlus RTPS Portal
- `https://rtpsappeal.bihar.gov.in/` — Bihar RTPS Appeal Portal
- `https://www.mpedistrict.gov.in/` — MP e-District (Lok Seva Management)
- `https://cmhelpline.mp.gov.in/` — MP CM Helpline Portal
- `https://rtps.assam.gov.in/` — Assam RTPS / Sewa Setu Portal
- `https://edistrict.up.gov.in/` — UP e-District Portal
- `https://jansunwai.up.nic.in/` — UP Jansunwai / IGRS Portal
- `https://edistrict.delhigovt.nic.in/` — e-District Delhi Portal (flagged `[OUTDATED]` >180 days)
- `https://mohua.gov.in/` — Ministry of Housing and Urban Affairs
- `https://www.india.gov.in/official-website-states-and-union-territories` — National Portal of India Directory

## Verification Commands
```bash
npx vitest run src/features/serviceDeliveryGuaranteeGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/serviceDeliveryGuaranteeGuide src/learn/routes/government-service-delivery-guarantee-deadline-compensation-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/serviceDeliveryGuaranteeGuide src/learn/routes/government-service-delivery-guarantee-deadline-compensation-guide.js
npm run build
```
