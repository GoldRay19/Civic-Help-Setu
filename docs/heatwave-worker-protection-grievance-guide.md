# Heatwave Public Facility & Worker Protection Grievance Guide (`#7323`)

## Scope & Safeguards
This guide is an **independent informational and navigation resource**. It is **not** affiliated with any government agency, does **not** file or track complaints, does **not** provide legal advice, and does **not** guarantee grievance outcomes.

There is **no live integration** with IMD weather feeds, cooling-centre occupancy, or government complaint portals. Always confirm current fees, statutory deadlines, work-hour orders, and portal availability directly on the linked official `.gov.in` / `.nic.in` sources.

**Medical emergency:** For acute heat illness (fainting, confusion, vomiting, hot dry skin), call **112** or **108** immediately before using any grievance workflow.

## Route & File Scope (Zero Shared-File Edits)
- **Auto-discovered route:** `/learn/heatwave-worker-protection-grievance-guide`
  - [`src/learn/routes/heatwave-worker-protection-grievance-guide.js`](../src/learn/routes/heatwave-worker-protection-grievance-guide.js)
- **Feature module:** [`src/features/heatwaveWorkerProtectionGrievanceGuide/`](../src/features/heatwaveWorkerProtectionGrievanceGuide/)
  - `catalog.js` — Verified official `.gov.in`/`.nic.in` links reused from Civic Help Setu, 9 state/UT profiles (`DL`, `MH`, `UP`, `GJ`, `KA`, `TN`, `OD`, `HR`, `BR`), 6 issue categories, 6 worker/site settings, emergency signpost, evidence checklists, follow-up stages, and clearly labelled `illustrative_demo` edge-case records (`sourceUrl: null`).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` plus extra scrubbing for OTP/PIN, IFSC, UPI, bank numbers, health disclosures, and house/flat addresses. Masks ticket references and enforces HTTPS-only official URLs and `tel:` emergency links.
  - `schema.js` — Validates record uniqueness, governance tiers, origins, statuses, real ISO dates, oldest-first version histories, bilingual copy, `null`/numeric fee & deadline fields, and strict `sourceUrl: null` for `illustrative_demo` entries.
  - `engine.js` — Computes freshness (`14d` / `30d` / `90d`), jurisdiction-aware authority routing with central fallback for unlisted states/UTs, branching links (BOCW, DGFASLI, e-Shram, MGNREGA social audit), emergency/retaliation warnings, search/filter helpers, and redacted summary output.
  - `storage.js` — Offline-safe browser persistence (`chs_hwg_checklist_v1`, `chs_hwg_drafts_v1`, `chs_hwg_corrections_v1`) with corruption recovery and in-memory fallback.
  - `translations.js` — English (`en`) and Hindi (`hi`) copy.
  - `GuidePanels.jsx` & `HeatwaveWorkerProtectionGrievanceGuide.jsx` — Accessible, responsive 4-tab UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first styles prefixed with `hwg-`, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.
  - Tests: `engine.test.js`, `privacyAndSchema.test.js`, `HeatwaveWorkerProtectionGrievanceGuide.test.jsx`, `HeatwaveWorkerProtectionGrievanceGuide.ssr.test.jsx`.

## Key Assumptions
1. Exact filing fees, statutory response deadlines, and seasonal afternoon work-stoppage cutoffs differ by state order and district heat alert; therefore they are intentionally kept `null` ("Not confirmed") instead of invented.
2. Only verified HTTPS `.gov.in` / `.nic.in` portals already catalogued in this repository are linked as `official_reference` entries.
3. Unlisted states/UTs fall back cleanly to Central directories (`CLC State Labour Departments Directory`, `MoLE SAMADHAN`, `NDMA`, `CPGRAMS`).
4. Optional user notes and correction drafts stay strictly in browser storage and are never transmitted to any server.

## Maintenance & Update Process
1. **Freshness review intervals (`maxAgeDays`):**
   - Local facility/disruption records: **14 days**
   - Seasonal heat advisories & district orders: **30 days**
   - National/state framework portals & directories: **90 days**
2. **Updating entries:**
   - Update `lastVerified` (`YYYY-MM-DD`) only after verifying the live official `.gov.in` / `.nic.in` source.
   - Append version changes to `history` in oldest-first order; mark replaced entries `superseded` with `supersededBy`.
   - If two official notices disagree, set `status: 'conflicting'` and populate bilingual `conflictNote`.
   - Keep `sourceUrl: null` on every `illustrative_demo` entry.
3. **Correction drafts:** Users can log redacted local correction drafts in the **Sources & Data Gaps** tab and share them via the repository issue tracker for maintainer verification.

## Verification Commands
```bash
npx vitest run src/features/heatwaveWorkerProtectionGrievanceGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/heatwaveWorkerProtectionGrievanceGuide src/learn/routes/heatwave-worker-protection-grievance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/heatwaveWorkerProtectionGrievanceGuide src/learn/routes/heatwave-worker-protection-grievance-guide.js
npm run build
```

## Relationship to Existing Heatwave Modules
This module complements and does not modify `#6962` (`heatwaveDisruptionWorkerHub`), `#6487` (`state-heat-action-plan-cooling-map`), `#6241` (`ward-heat`), `HeatwaveActionDashboardPage`, or `UpHeatwaveReliefMap`.
