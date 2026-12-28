# Disaster Shelter Accessibility, Capacity and Essential-Service Directory (`#6961`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/disaster-shelter-accessibility-capacity-directory`
  - Registry file: [`src/learn/routes/disaster-shelter-accessibility-capacity-directory.js`](../src/learn/routes/disaster-shelter-accessibility-capacity-directory.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx`. Shared files (`src/App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `Services.jsx`, `src/locales/*.json`) are left completely untouched for zero merge conflicts.
- **Feature directory:** [`src/features/disasterShelterAccessibilityDirectory/`](../src/features/disasterShelterAccessibilityDirectory/)
  - `catalog.js` — Central, state, district, and local-body tier rules; verified `.gov.in` / `.nic.in` official references; clearly labelled `illustrative_demo` shelter records covering accessibility, capacity definitions, essential services, and uncertainty states (`verified`, `outdated`, `conflicting`, `unavailable`, `incomplete`); document preparation checklists; process stages; status explanations; escalation ladder; correction categories; plain-language glossary.
  - `translations.js` — Plain-language UI labels (`en`, `hi`).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds shelter-specific masking for UDID/ration/medical/PM-JAY/ABHA card IDs, camp/notice references, bank IFSC/UPI handles, OTPs/PINs, and exact GPS coordinates; blocks disallowed upload keys.
  - `schema.js` — Strict validators for ISO calendar dates (`YYYY-MM-DD`), official HTTPS `.gov.in` / `.nic.in` URLs (rejecting HTTP, non-official hosts, embedded credentials, and query/fragment tokens), source records, shelter records, and correction report drafts.
  - `engine.js` — Pure domain logic for freshness checks (`>180` days → `outdated`), non-fabricated capacity evaluation, four-tier jurisdiction routing with overlap/uncertainty flags, safe directory/source filtering, checklist tailoring, stage/escalation provenance attachment, data-health summary counts, redacted `.txt`/`.json` local summary export, and unsent correction-report draft generation.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_disaster_shelter_accessibility_directory_v1`) with zero writes prior to explicit opt-in, automatic pre-save redaction, one-click purge on withdrawal, and in-memory fallback.
  - `DirectoryPanels.jsx` — Modular accessible UI panels (`ProvenanceMeta`, `ShelterCard`, `DocumentPrepPanel`, `StagesAndStatusPanel`, `EscalationPanel`, `SourcesPanel`, `CorrectionReportPanel`, `GlossaryPanel`).
  - `DisasterShelterAccessibilityDirectory.jsx` — Responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first responsive CSS with non-color-only status badges, `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Data Flow

```mermaid
flowchart LR
    A["Static Bundled Catalog (catalog.js)"] --> B["Schema & URL Validators (schema.js)"]
    A --> C["Domain Engine (engine.js)"]
    U["User Decision Points (State, Local Body, Hazard, Priority)"] --> C
    C --> D["Authority Pathway & Illustrative Shelter Directory UI"]
    D --> E["Optional Note & Checklist"]
    E --> F["Privacy Redaction (privacy.js)"]
    F --> G["Consent-Gated Local Draft (storage.js)"]
    F --> H["Redacted Export (.txt / .json) or Unsent Correction Draft"]
```

1. **Static Catalogue Load:** All rules, official reference links, illustrative shelter records, checklists, process stages, and escalation options are bundled locally — zero external API calls.
2. **Client-Side Routing & Filtering:** Users pick State/UT, Managing Local Body, Hazard Context, and Accessibility/Service Priority. `resolveAuthorityPathway()` resolves the competent tier (`central`, `state`, `district`, `local_body`), overlap warnings, separation notices, and point-of-use provenance metadata.
3. **Capacity Transparency:** `evaluateShelterCapacity()` separates `designRated`, `usableFloorEstimate`, `accessibleSpaces`, and `reportedOccupancy`. Remaining space is never fabricated for `conflicting`, `outdated`, `unavailable`, or `incomplete` records.
4. **Offline & UI States:** Listens to browser `online`/`offline` events and renders accessible status banners. Supports `ready`, `loading`, `empty`, and `error` preview states via `AsyncStatePanel`.
5. **No Transmission:** Zero personal or report data leaves the browser. Official links open external `.gov.in` / `.nic.in` sites directly with `rel="noopener noreferrer"`.

## Source Maintenance Playbook
1. **Required Metadata per Source & Shelter Record:**
   - `authority` — issuing government or statutory body
   - `sourceUrl` — valid HTTPS `.gov.in` / `.nic.in` URL with no query parameters or fragments
   - `lastVerifiedAt` — strict ISO `YYYY-MM-DD` review date
   - `geography` — exact national, state, district, or local-body scope
   - `ruleVersion` — version string linked to review cycle
   - `freshnessState` — `verified`, `outdated`, `conflicting`, `unavailable`, or `incomplete`
2. **Freshness Threshold:** `evaluateSourceStatus()` automatically marks `verified` records older than **180 days** as `[OUTDATED]`.
3. **Handling Incomplete, Conflicting, Unavailable, or Outdated Data:**
   - Never guess local opening status, live bed counts, fees, phone numbers, or SLA deadlines.
   - Mark missing accessibility/capacity fields as `incomplete` (`[INCOMPLETE]`).
   - Mark disagreeing official documents as `conflicting` (`[CONFLICT]`).
   - Mark missing public/live feeds as `unavailable` (`[UNAVAILABLE]`).
   - Mark stale verification snapshots (`>180` days) as `outdated` (`[OUTDATED]`).
   - Tag non-live sample directory records strictly as `dataKind: 'illustrative_demo'`.
4. **Update Procedure:** Verify the live HTTPS `.gov.in`/`.nic.in` URL, bump `ruleVersion`, update `lastVerifiedAt`, and re-run `privacyAndSchema.test.js` and `engine.test.js`.

## Correction Reporting Workflow
1. Open the **Report Correction** tab.
2. Choose an issue category (`outdated_url`, `accessibility_gap`, `capacity_mismatch`, `essential_service_change`, `authority_change`, `conflicting_guidance`, or `privacy_concern`).
3. Provide the geography, optional HTTPS `.gov.in` / `.nic.in` link, and a concise summary (minimum 15 characters, zero personal/medical data).
4. `buildCorrectionReportDraft()` validates inputs and masks any detected sensitive text, outputting an **unsent local JSON draft** (`transmitted: false`).
5. Review the redacted JSON and submit verified updates via a GitHub issue or PR against `src/features/disasterShelterAccessibilityDirectory/catalog.js`.

## Privacy Guarantees & Scope Limits
- **No file uploads** accepted anywhere in the workflow.
- **Data minimization:** Explicit warnings tell users not to enter names, phone numbers, emails, Aadhaar/PAN, UDID, medical conditions, ration/health card numbers, OTPs, bank/IFSC/UPI details, or precise GPS coordinates.
- **Consent-gated storage:** Zero writes to `localStorage` until explicit opt-in; one-click withdrawal purges stored data.
- **Scope boundary:** Information and navigation aid only — NOT a government service, shelter bed reservation system, legal determination, emergency dispatch service, or guarantee of outcome. In immediate life-safety danger, dial **112**.

## Verification Commands
```bash
npx vitest run src/features/disasterShelterAccessibilityDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterShelterAccessibilityDirectory src/learn/routes/disaster-shelter-accessibility-capacity-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/disasterShelterAccessibilityDirectory src/learn/routes/disaster-shelter-accessibility-capacity-directory.js
npm run build
```
