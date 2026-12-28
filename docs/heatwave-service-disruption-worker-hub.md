# Heatwave Public Service Disruption & Worker Protection Information Hub (`#6962`)

## Scope & Non-Government Boundary
This hub is an **information and navigation aid only**. It is **not** a government service, legal determination, emergency dispatch system, or guarantee of outcome. Civic Help Setu never files, forwards, or approves grievances on behalf of residents or workers.

For acute heat illness (fainting, confusion, vomiting, hot dry skin), call **108** (ambulance) or **112** (national emergency) immediately.

## Route & Module Architecture
- **Auto-discovered route:** `/learn/heatwave-service-disruption-worker-hub`
  - Registry file: [`src/learn/routes/heatwave-service-disruption-worker-hub.js`](../src/learn/routes/heatwave-service-disruption-worker-hub.js) (automatically discovered by `src/learn/LearnRoutes.jsx` — zero edits to `App.jsx`, `Navbar.jsx`, `Services.jsx`, locales, API handlers, or Firestore rules).
- **Feature directory:** [`src/features/heatwaveDisruptionWorkerHub/`](../src/features/heatwaveDisruptionWorkerHub/)
  - `catalog.js` — Central/state/district/local-body metadata, verified official HTTPS links reused from Civic Help Setu, 9 state/UT profiles + unlisted-state fallback, process stages, status explanations, category document checklists, and clearly labeled `illustrative_demo` records exercising edge cases.
  - `privacy.js` — Redacts phones, Aadhaar, PAN, emails, Voter/Passport IDs, OTP/PIN/IFSC/UPI/card/account numbers, health notes, home-address markers, and GPS coordinates (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), masks grievance ticket codes, and validates HTTPS-only URLs.
  - `schema.js` — Validates catalog uniqueness, governance tiers, categories, origins, real ISO calendar dates, oldest-first version histories, bilingual copy, and HTTPS URL invariants (`illustrative_demo` must set `sourceUrl: null`).
  - `engine.js` — Computes freshness/staleness (`14d` local disruptions & shelters, `30d` advisories/district orders, `90d` framework plans), jurisdiction routing with central fallback, escalation ladders, retaliation-sensitive guidance, and redacted copy/print summaries.
  - `storage.js` — Offline-first `localStorage` persistence with in-memory fallback (`chs_heatwave_disruption_worker_notes_v1`, `chs_heatwave_disruption_worker_docs_v1`, `chs_heatwave_disruption_worker_corrections_v1`).
  - `translations.js` — English (`en`) and Hindi (`hi`) copy.
  - `GuidedPanels.jsx` & `HeatwaveDisruptionWorkerHub.jsx` — Accessible, responsive UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
  - `workspace.css` — Mobile-first stylesheet with `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Data Flow
```text
Verified Static Catalog (catalog.js)
        │
        ▼
Schema Validator (schema.js) ──► Rejects invalid dates, non-HTTPS URLs, duplicate IDs,
        │                         or illustrative_demo rows with a live sourceUrl
        ▼
Freshness & Routing Engine (engine.js)
  ├── Evaluates age against maxAgeDays (14d / 30d / 90d) -> current | outdated
  ├── Preserves explicit flags: conflicting | incomplete | unavailable | superseded
  └── Matches Central / State / District / Local-Body stack (or unlisted fallback)
        │
        ▼
Client-Side UI (HeatwaveDisruptionWorkerHub.jsx)
  ├── Zero network calls / zero backend submissions
  ├── Offline banner reflects navigator.onLine
  └── Optional Notes, Checklist & Correction Drafts
        │
        ▼
Privacy Layer (privacy.js) ──► Redacts PII, secrets, health notes, addresses
        │                       & masks ticket IDs before localStorage write
        ▼
Browser localStorage (with in-memory fallback)
```

## Source Maintenance Policy
1. **Freshness review intervals (`maxAgeDays`):**
   - Local water/power disruption & cooling-centre records: **14 days**
   - Seasonal heat advisories & district orders: **30 days**
   - National/state framework portals & directories: **90 days**
2. **Updating a rule or source URL:**
   - Append the new version to `history` in oldest-first order; mark replaced entries `superseded`.
   - Keep unknown dates, shift thresholds, or hours explicitly `null` — never invent values.
   - Update `lastVerified` (`YYYY-MM-DD`) only after inspecting the live `.gov.in` / `.nic.in` source.
   - If two official passages disagree, set `status: 'conflicting'` and populate `conflictNote`.
   - If an upstream feed is offline or unindexed, set `status: 'unavailable'` and provide a verified fallback link.
3. **Never add fake live URLs:** Every `illustrative_demo` record must keep `sourceUrl: null`.

## Correction Reporting Workflow
Residents, workers, or volunteers who notice an outdated rule, broken link, conflicting date, incomplete metadata, or wrong jurisdiction can:
1. Open the **Notes & Corrections** tab in this hub.
2. Select the affected record ID (or `general` for unlisted states) and issue type (`outdated`, `conflict`, `broken_link`, `incomplete`, or `wrong_jurisdiction`).
3. Describe the discrepancy with zero personal information (any accidentally pasted PII, phone, Aadhaar, OTP, bank/UPI, or health details are scrubbed automatically).
4. Optionally attach a suggested official `https://` government URL.
5. Generate a **local correction draft** — drafts stay in browser storage and are **never transmitted automatically** — then share the redacted summary via the repository's public issue tracker for maintainer verification.

## Verification Commands
```bash
npx vitest run src/features/heatwaveDisruptionWorkerHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/heatwaveDisruptionWorkerHub src/learn/routes/heatwave-service-disruption-worker-hub.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/heatwaveDisruptionWorkerHub src/learn/routes/heatwave-service-disruption-worker-hub.js
```

## Relationship to Existing Modules
Preserves `#6487` (`/learn/state-heat-action-plan-cooling-map`), `#6241` (`/learn/ward-heat`), `#3793` (`HeatwaveActionDashboardPage`), and `#983` (`UpHeatwaveReliefMap`) untouched to prevent regressions and merge conflicts.
