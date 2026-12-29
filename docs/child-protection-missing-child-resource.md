# Child Protection Committee and Missing Child Reporting Resource (`#7290`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/child-protection-missing-child-resource`
  - Route module: [`src/learn/routes/child-protection-missing-child-resource.js`](../src/learn/routes/child-protection-missing-child-resource.js)
  - Auto-discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js', { eager: true })` — **zero edits** required to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or existing child-protection files (`src/data/childProtectionOfficialData.js`, `src/services/childProtectionDirectoryService.js`, `src/services/childProtectionChecklistService.js`).

## Module Structure
Under `src/features/childProtectionMissingChildResource/`:
- `schema.js` — Strict calendar date validation (`YYYY-MM-DD`), data status enums (`verified`, `stale`, `conflicting`, `expired`, `unavailable`, `missing`), routing intake validation, and PR source draft schema validator.
- `privacy.js` — Reuses shared `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; enforces **Section 74 of the JJ Act, 2015** by blocking child-identifying keys (`childName`, `photo`, `dob`, `schoolName`, `address`, `aadhaar`, `firNumber`, `narrative`, etc.); redacts PII/secrets; allowlists HTTPS `.gov.in` / `.nic.in` URLs and neutral Quick-Exit destinations.
- `catalog.js` — Official central and state sources (`112`, `1098`, `139`, `1930`, `15100`, Mission Vatsalya unified portal, legacy merged TrackChild/Khoya-Paya notices, JJ Act 2015 Section 74, Supreme Court *Bachpan Bachao Andolan* mandatory FIR directive, NCPCR e-BaalNidan & POCSO e-Box, Cyber Crime Portal, 9 state profiles + central fallback), traceable rules, non-identifying checklists, safety tips, glossary, and release history.
- `engine.js` — Pure, deterministic routing, 180-day freshness audit (`resolveEffectiveStatus` auto-promotes old `verified` records to `stale`), directory filtering, checklist progress, redacted JSON export, and local-only Admin draft validation/sanitization.
- `storage.js` — **Session-only by default** (zero `localStorage` writes unless explicit opt-in consent is checked), pre-save disallowed-key stripping & PII redaction, instant Clear / Quick-Exit purge, and safe in-memory fallback.
- `translations.js` — Bilingual plain-language UI copy (`en`, `hi`) and neutral discreet-mode headings.
- `ResourcePanels.jsx` — Accessible panels for step-by-step routing results, traceable eligibility/fee/deadline/authority rules, non-identifying checklist & redacted JSON/print export, searchable official sources directory (`LoadingState` / `EmptyState` / `ErrorState`), safety practices, glossary, and release history.
- `AdminMaintenancePanel.jsx` — Local-only maintainer dashboard showing freshness counts and validating PR-ready JSON source record drafts without mutating live data or contacting any server.
- `ChildProtectionMissingChildResource.jsx` — Responsive, keyboard-accessible workspace reusing `StandardPageHeader` with emergency-first strip, Section 74 notice, non-affiliation disclaimer, discreet mode, Quick Exit, and arrow-key tab navigation.
- `workspace.css` — Mobile-first styles with `:focus-visible`, ≥44px touch targets, non-color-only status badges (`[VERIFIED]`, `[STALE]`, `[CONFLICTING]`, `[EXPIRED]`, `[UNAVAILABLE]`, `[MISSING]`), `prefers-reduced-motion`, and `@media print`.

## Assumptions & Transparent Disclosures
1. **Independent informational platform:** Civic Help Setu is not affiliated with any government agency, police station, CWC, DCPU, SJPU, NCPCR, or court. It cannot file FIRs, upload to TrackChild/Khoya-Paya, track live cases, or guarantee outcomes.
2. **Strict child data minimization (Section 74, JJ Act 2015):** No child names, photos, DOBs, schools, addresses, medical records, or incident narratives are collected, stored, or exported. There is no public missing-child noticeboard.
3. **No live status integration:** Live CWC bench sitting calendars, DCPU duty rosters, police CCTNS status, and Child Care Institution (CCI) bed occupancy are **not** connected (`src-live-cwc-feed` is explicitly flagged `[MISSING]`).
4. **Merged/superseded portals:** Standalone TrackChild (`src-trackchild-legacy`) and Khoya-Paya (`src-khoyapaya-legacy`) entries are retained transparently as `[EXPIRED]` notices directing users to the unified **Mission Vatsalya Portal** (`missionvatsalya.wcd.gov.in`).
5. **State/local edge cases disclosed explicitly:**
   - **Kerala (`src-kl-wcd`)**: `lastVerifiedDate: '2026-03-10'` (>180 days before `2026-12-29`) → automatically promoted to `[STALE]`.
   - **Delhi NCT (`src-dl-dcpu`)**: flagged `[CONFLICTING]` due to divergent published district CWC bench addresses/boundaries; confirm via `1098` / `112`.
   - **West Bengal (`src-wb-wcd`), Uttar Pradesh (`src-up-wcd`), Gujarat (`src-gj-wcd`)**: portal URL intentionally blank and flagged `[UNAVAILABLE]` rather than guessing unverified URLs.
   - **Other State / UT (`other_state_ut`)**: transparent central fallback flagged `[MISSING]` for state-specific records.
6. **Quick-Exit limitation:** Quick Exit purges session/optional local storage and redirects to a neutral HTTPS site, but cannot erase browser history or ISP/router logs.
7. **Admin panel boundary:** The Admin Maintenance tab validates JSON drafts locally in the browser and never writes to any backend or live dataset.

## Content-Update & Maintenance Process
1. Re-verify all HTTPS `.gov.in` / `.nic.in` URLs, helpline numbers, fee disclosures, and statutory citations every **90–180 days**.
2. Open the **Admin Maintenance** tab to inspect freshness counts (`verified`, `stale`, `autoPromotedStale`, `conflicting`, `expired`, `unavailable`, `missing`, `rejectedUrls`).
3. Draft proposed record updates in the validator to verify strict schema compliance, zero child-identifying keys, and `.gov.in` / `.nic.in` HTTPS URL allowlisting.
4. Update `OFFICIAL_SOURCES`, `STATE_PROFILES`, `ELIGIBILITY_RULES`, `RELEASE_HISTORY`, and `GUIDE_META.ruleVersion` / `lastReviewedDate` in `catalog.js` via Pull Request review.
5. Never delete caveats or guess URLs when a portal moves or goes down — change `dataStatus` to `stale`, `conflicting`, `expired`, `unavailable`, or `missing`.
6. Run the verification commands below before merging.

## Verification Commands
```bash
npx vitest run src/features/childProtectionMissingChildResource src/learn/LearnRoutes.test.jsx
npx eslint src/features/childProtectionMissingChildResource src/learn/routes/child-protection-missing-child-resource.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/childProtectionMissingChildResource src/learn/routes/child-protection-missing-child-resource.js
npm run build
```
