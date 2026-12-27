# Railway Station Passenger Facility Complaint and Divisional Escalation Tracker

Issue: `#6105`  
Route: `/learn/railway-station-facility-tracker`

## Scope & Distinctness

Existing railway-related pages in Civic Help Setu cover narrower workflows:
- `/railway-divyangjan-assistance` (`#4778`) — accessibility and Divyangjan journey assistance enquiries.
- `/learn/railway-parcel-complaint-channel` (`#5564`) — parcel-office consignment complaints.
- `src/data/nsoc26-guides/railway-station-lift-status-reporting.js` — short session-only lift outage worksheet.

This feature adds a distinct, unified capability covering **lifts, drinking water, signage, toilets, and passenger assistance** with **division-specific routing**, **five separated jurisdiction layers** (national, state, district, municipal, agency-specific), **source provenance and freshness tracking**, **amendment history**, **review/audit workflow**, **draft recovery**, **privacy-safe evidence chronology**, and **printable summaries**. Cross-links to `#4778` and `#5564` prevent duplication and guide residents cleanly.

## Architecture & File Isolation

Registered automatically via `src/learn/routes/railway-station-facility-tracker.js` through `src/learn/LearnRoutes.jsx`. No shared navigation, catalogue, or router files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`, `firebase/firestore.rules`) were modified.

Module layout under `src/features/railwayStationFacilityTracker/`:
- `schemas.js` — Facility categories, jurisdiction levels, data layers (`official_record`, `general_guidance`, `user_note`), verification statuses, escalation tiers, HTTPS/official-domain URL checks, ISO date validation, jurisdiction-boundary warnings, record validation, citizen draft validation, and `0.9.0` → `1.0.0` legacy record migration.
- `privacy.js` — Reuses `src/utils/dataMinimization.js` (`minimizeForExternal`, `redactPersonalData`, `redactSecrets`, `stripUrlForSharing`), adds railway-specific detectors/redactors (passwords, OTPs, bank account/IFSC, PNR/UTS/ticket numbers, UDID/disability certificate IDs), recursive log sanitization, formula-safe CSV escaping, and role-based permission checks (`citizen` vs `reviewer`).
- `i18n.js` — Multilingual-ready message catalog (`en` baseline, `hi` and `mr` starter parity with fallback) plus plain-language glossary explaining `RailMadad`, `CPGRAMS`, `DRM`, `Sr. DCM`, `Zone vs Division`, `RPF vs GRP`, `Divyangjan`, and `FOB`.
- `catalog.js` — Representative dataset (no fabricated live statuses, fees, deadlines, approvals, or personal contacts). Covers all 5 facility types, all 5 jurisdiction layers, verified vs general guidance, amendment history, and flagged review states (`stale`, `superseded`, `conflicting`, `unavailable`, `incomplete`).
- `trackerEngine.js` — Pure functions for freshness/health evaluation (90-day stale threshold), filtering, duplicate detection (public records & draft-vs-note), escalation path routing, role-gated reviewer notes and status updates with auditable change history, printable plain-text summary builder, and safe CSV/JSON exporters.
- `storage.js` — SSR-safe `localStorage` draft recovery and local workspace persistence (`civic_setu_railway_station_facility_tracker_v1`).
- `tracker.css` — Responsive dark/light theme styles using `src/index.css` CSS custom properties, high-contrast focus outlines, low-bandwidth compact mode, reduced-motion support, and print stylesheet.
- `RailwayStationFacilityTracker.jsx` — Accessible React workspace reusing `isFormDirty` (`src/utils/formDraft.js`) and `fillTextPrintWindow` (`src/utils/printHtml.js`), with keyboard-navigable tabs, `aria-live` status updates, offline detection, loading/empty/error/retry states, draft recovery, and printable summary.

## Source Provenance & Freshness Policy

Official portal links catalogued in `catalog.js`:
- RailMadad — `https://railmadad.indianrailways.gov.in/`
- Indian Railways Official Portal — `https://indianrailways.gov.in/`
- CPGRAMS / PGPortal — `https://pgportal.gov.in/`

All illustrative divisional, state, district, and municipal boundary records carry `isIllustrativeSample: true` and are visibly labelled as illustrative examples. Records older than 90 days since `lastVerifiedAt` are automatically flagged `stale` for re-verification.

## Privacy & Security Guarantees

- Never requests passwords, OTPs, full identity numbers, bank credentials, or medical/disability certificate numbers.
- Redacts sensitive patterns automatically from logs, user-entered chronology notes, printable summaries, and CSV/JSON exports.
- No `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, or `eval`.
- No real personal data or credentials appear in fixtures, examples, or tests.

## Verification

```bash
npx vitest run src/features/railwayStationFacilityTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/railwayStationFacilityTracker src/learn/routes/railway-station-facility-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/railwayStationFacilityTracker src/learn/routes/railway-station-facility-tracker.js
npm run build
```
