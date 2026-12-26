# Public Municipal Park Facility Closure, Maintenance Contract & Restoration Accountability Tracker

Issue: `#5511`  
Routes:
- `/learn/municipal-park-closure-tracker`
- `/learn/municipal-park-closure-tracker/report-outdated`

## Architecture & File Isolation

Registered automatically via `src/learn/routes/municipal-park-closure-tracker.js` through `src/learn/LearnRoutes.jsx`, avoiding edits to shared routing or catalogue files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`).

Module layout under `src/features/municipalParkClosureTracker/`:
- `schemas.js` — Entity definitions, closure scopes/reasons, confidence statuses, prohibited PII/child-image/park-security/breach-inference keys, HTTPS `.gov.in`/`.nic.in` validation, and `0.9.0` -> `1.0.0` legacy record migration.
- `privacy.js` — Privacy & child-safety guards rejecting children's images and sensitive park security details (CCTV blind spots, guard schedules, lock/alarm codes), redacting reporter identities/PII/exact GPS/home details, preventing contractor breach/misappropriation inference, role-gating editorial actions, and formula-safe CSV escaping.
- `ingestion.js` — Provenance validation, milestone-vs-completion comparison (`breachInferred: false`), conflicting reopening notice detection, contractor reassignment extraction, source health checks, and outdated-record reporting/triage.
- `trackerEngine.js` — Tracker indexing, multi-facet filtering, separated timeline builder, accessible plain-text summary generator, and CSV/JSON exporters.
- `catalog.js` — Representative dataset covering partial closures, emergency maintenance (with `"Not officially published"` expected reopening), revised completion dates, contractor changes, conflicting reopening notices, stale/unavailable links, and separated citizen observations.
- `storage.js` — Browser `localStorage` persistence (`civic_setu_municipal_park_closure_tracker_v1`) with SSR guard and reset support.
- `MunicipalParkClosureTracker.jsx`, `ReportOutdatedRoute.jsx`, `tracker.css` — Accessible multi-tab React workspace and dedicated `/report-outdated` route.

## Acceptance Criteria Guarantees

1. **No contractor breach or misappropriation inference**: Schedule variance is calculated as factual calendar days only; accusatory claims in records, citizen reports, or ingestion batches are blocked.
2. **Official vs citizen separation**: Three explicit layers (`official_record`, `derived_comparison`, `citizen_observation`) prevent unverified citizen observations from modifying official status.
3. **Provenance, dates & confidence status**: Every official notice, contract, work order, and completion record displays HTTPS source links, published/verified dates, checksums, and explicit confidence status.
4. **Privacy, child safety & park security**: Children's images, reporter identities, exact GPS/residential numbers, and sensitive park security details are rejected or redacted prior to display/storage.
5. **Accessible status views & outdated-record route**: Semantic landmarks, keyboard tabs, `aria-live` status feedback, accessible table headers, plain-text summary view, and `/learn/municipal-park-closure-tracker/report-outdated`.

## Verification

```bash
npx vitest run src/features/municipalParkClosureTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalParkClosureTracker src/learn/routes/municipal-park-closure-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/municipalParkClosureTracker src/learn/routes/municipal-park-closure-tracker.js
npm run build
```
