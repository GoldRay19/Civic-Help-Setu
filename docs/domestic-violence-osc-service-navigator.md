# Domestic Violence Protection and One-Stop Centre Service Navigator (`#7291`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/domestic-violence-osc-service-navigator`
  - Route module: [`src/learn/routes/domestic-violence-osc-service-navigator.js`](../src/learn/routes/domestic-violence-osc-service-navigator.js)
  - Auto-discovered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js', { eager: true })` — zero edits required to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or any shared registry.
  - Intentionally separate from the existing `/learn/domestic-violence-protection-officer-route-navigator` (`#3302`) and backend service `src/services/issue3332OneStopCentreNavigatorService.js` (`#3332`).

## Module Structure
Under `src/features/domesticViolenceOscServiceNavigator/`:
- `schema.js` — Strict calendar date validation (`YYYY-MM-DD`), source status enums (`verified`, `stale`, `conflicting`, `expired`, `unavailable`, `missing`), intake validation, and source draft schema checks.
- `privacy.js` — Reuses shared `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; blocks sensitive narrative, upload, credential, and identity keys; detects and redacts PII (Aadhaar, PAN, phone, email, IFSC, UPI, bank account, FIR/CNR, GPS); enforces official HTTPS `.gov.in` / `.nic.in` allowlisting; validates safe Quick-Exit URLs.
- `catalog.js` — Verified central/state official sources (`112`, `181`, `1098`, `15100`, `1930`, Mission Shakti / Sakhi OSC, Shakti Sadan, PWDVA 2005, NALSA Sec. 12(c), Cyber Crime Portal, eCourts, 9 state profiles + central fallback), eligibility/fee/deadline rules, non-identifying document checklist, local availability limits, discreet safety tips, glossary, and release history.
- `engine.js` — Pure, testable logic for source freshness auditing (`>180 days` automatic stale promotion), filtering, jurisdiction-aware pathway routing, checklist progress, redacted JSON export, and local-only administrator draft validation.
- `storage.js` — **Session-Only by default** (zero `localStorage` writes until explicit opt-in consent), pre-save disallowed-key stripping & PII redaction, instant Quick-Clear / Quick-Exit purge, and safe in-memory fallback.
- `translations.js` — Plain-language bilingual UI copy (`en`, `hi`) and neutral discreet-mode labels.
- `ServicePanels.jsx` — Accessible sub-panels for follow-up steps, traceable rules, non-identifying checklist & export, availability limits & legal aid, searchable official sources directory, safety tips, and glossary.
- `AdminMaintenancePanel.jsx` — Local-only maintainer dashboard showing freshness counts and validating PR-ready JSON source record drafts without mutating live data.
- `DomesticViolenceOscServiceNavigator.jsx` — Responsive, keyboard-accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`). Includes Discreet Mode toggle, Quick Exit purge + neutral redirect, and arrow-key tab navigation.
- `workspace.css` — Mobile-first CSS with `:focus-visible`, ≥44px touch targets, non-color-only text badges, `prefers-reduced-motion`, and `@media print`.

## Assumptions & Transparent Limitations
1. **Independent informational platform:** Civic Help Setu is not affiliated with any government agency, Sakhi One Stop Centre, Protection Officer, police agency, court, or Legal Services Authority. It does not file complaints, guarantee outcomes, or collect personal narratives.
2. **No live availability integration:** Live OSC shelter bed occupancy, desk open status, escort vehicle availability, and Protection Officer duty rosters are **not** integrated. Every affected pathway explicitly states this limit and directs users to confirm via `181` / `112`.
3. **Explicit edge-case disclosures in the catalog:**
   - **Kerala (`src-kl-wcd`)**: `lastVerifiedDate: '2026-03-10'` (>180 days before `2026-12-29`) to demonstrate automatic `[STALE]` flagging.
   - **Delhi (`src-dl-wcd`)**: flagged `[CONFLICTING]` for divergent published district duty-roster disclosures.
   - **Uttar Pradesh (`src-up-wcd`)**: URL intentionally blank with `[UNAVAILABLE]` rather than guessing an unverified portal link.
   - **Legacy Swadhar Greh / Ujjawala (`src-swadhar-legacy`)**: retained explicitly as `[EXPIRED]` because both were merged into Shakti Sadan under Mission Shakti.
   - **Live District Feed (`src-district-live-feed`)**: flagged `[MISSING]` to disclose that no verified real-time public feed is connected.
   - **Other State / UT (`other_state_ut`)**: transparent central fallback flagged `[MISSING]` for state-specific rules.
4. **Indicative statutory timelines:** PWDVA Section 12(4)–(5) aims (first hearing within 3 days, endeavour to dispose within 60 days) are statutory directions, not guaranteed completion dates.
5. **Discreet Exit boundary:** Quick Exit clears session/opt-in storage and replaces the current page with a neutral HTTPS site, but cannot delete browser history or Wi-Fi router logs.
6. **Local-only admin tools:** The Administrator Maintenance tab validates JSON drafts locally in the browser and never writes to a backend or live catalog.

## Content-Update & Maintenance Process
1. Re-verify official HTTPS `.gov.in` / `.nic.in` links, nodal departments, fee statements, and statutory provisions every **90–180 days**.
2. Use the **Admin Maintenance** tab to inspect freshness counts and validate a proposed source record as a sanitized, PR-ready JSON snippet.
3. Update `OFFICIAL_SOURCES`, `STATE_PROFILES`, `ELIGIBILITY_RULES`, `RELEASE_HISTORY`, and `GUIDE_META.ruleVersion` / `lastReviewedDate` in `catalog.js` via Pull Request review.
4. When a link moves, conflicts, expires, or goes offline, update `dataStatus` (`stale`, `conflicting`, `expired`, `unavailable`, `missing`) rather than deleting caveats or guessing URLs.
5. Re-run the verification suite below before merging.

## Verification Commands
```bash
npx vitest run src/features/domesticViolenceOscServiceNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/domesticViolenceOscServiceNavigator src/learn/routes/domestic-violence-osc-service-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/domesticViolenceOscServiceNavigator src/learn/routes/domestic-violence-osc-service-navigator.js
npm run build
```
