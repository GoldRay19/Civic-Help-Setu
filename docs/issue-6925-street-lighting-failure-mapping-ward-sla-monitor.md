# Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor (#6925)

## Overview & Non-Impersonation Scope
Route: `/learn/street-lighting-failure-mapping-ward-sla-monitor`

This self-contained, jurisdiction-aware civic workflow helps residents, commuters, and ward groups identify the correct **central, state, district, and local-body** authority for street lighting outages, map non-personal dark stretches/pole failures locally, track repair SLAs against official receipt target dates, review official source freshness, and prepare safe escalation records.

**Scope boundary:** This feature is an **information and navigation aid only**. Civic Help Setu is **not** a government service, does **not** dispatch repair crews or submit complaints, does **not** verify municipal road ownership, makes **no** legal determinations, is **not** an emergency dispatch system (call `112` and DISCOM `1912` where active for immediate electrical hazards), and provides **no** guarantee of outcome.

## Architecture & Runtime Data Flow
No shared application files (`src/App.jsx`, `package.json`, etc.) are modified. `src/learn/LearnRoutes.jsx` auto-discovers the route file:

- `src/learn/routes/street-lighting-failure-mapping-ward-sla-monitor.js` — lazy-loaded learn route definition.
- `src/features/streetLightingFailureWardSla/schema.js` — enumerations, freshness thresholds (`AGING_AFTER_DAYS = 90`, `STALE_AFTER_DAYS = 180`), SLA windows (`PREMATURE_CLOSURE_DAYS = 14`, `REPEAT_OUTAGE_WINDOW_DAYS = 60`), date validator, and `ALLOWED_OFFICIAL_HOSTS`.
- `src/features/streetLightingFailureWardSla/privacy.js` — allowlist-enforced `safeHttpsUrl()`, PII/location auto-redaction (`redactSensitiveText()`), `maskReferenceId()`, `stripForbiddenKeys()`, and sanitizers for map observations, tracker entries, and source correction drafts.
- `src/features/streetLightingFailureWardSla/catalog.js` — 7 state/UT profiles plus national fallback (`OTHER`), official source snapshots across all 6 provenance states (`verified`, `aging`, `stale`, `incomplete`, `conflicting`, `unavailable`), tailored document checklist, 6-stage complaint lifecycle, status glossary, escalation ladder, explicitly labelled `SYNTHETIC_MAP_SAMPLES`, and verified internal cross-links.
- `src/features/streetLightingFailureWardSla/engine.js` — pure deterministic functions (`evaluateSourceFreshness`, `evaluateRepairSla`, `buildWardSlaSummary`, `buildJurisdictionPlan`, filter helpers, sanitized text/JSON exporters, and local correction draft builder).
- `src/features/streetLightingFailureWardSla/storage.js` — safe `localStorage` persistence with automatic in-memory fallback for SSR/private browsing; re-sanitizes on every load and save.
- `src/features/streetLightingFailureWardSla/translations.js` — English (`en`) and Hindi (`hi`) UI chrome copy with transparent bilingual scope note.
- `src/features/streetLightingFailureWardSla/WorkflowPanels.jsx` & `StreetLightingFailureWardSlaMonitor.jsx` — responsive, accessible 5-tab workspace with loading, empty, validation, offline, and error/retry states.
- `src/features/streetLightingFailureWardSla/workspace.css` — mobile-first, high-contrast, reduced-motion, and print-friendly scoped styles.

### Data Flow
1. Resident selects failure type, state/UT, local-body/road-agency track, corridor priority, privacy context, and official SLA receipt status.
2. `buildJurisdictionPlan()` deterministically computes contextual alerts (electrical hazard `112`/`1912`, split road ownership, premature closure/repeat outage, unverified SLA notice, extra privacy warning, and source freshness flags), a 4-tier authority map, tailored document checklist, and point-of-use official sources.
3. On **Failure Map & SLA Monitor**, synthetic demonstration records are visibly separated from user-entered `local_observation` entries. `evaluateRepairSla()` calculates status strictly from observed/reported dates and user-entered official receipt target dates—never inventing unverified municipal SLA hours.
4. Optional checklist ticks, local pole observations (max 40), and follow-up notes (max 30) remain strictly inside browser `localStorage` (or memory fallback). Zero network calls or server submissions occur.
5. Exports (`Text` / `JSON`) and correction report drafts always set `transmitted: false` and `officiallyConfirmed: false`.

## Privacy & Sensitive Submission Protection
- Collects **no** names, phone numbers, emails, Aadhaar/PAN/EPIC/passport, home/flat/door numbers, PIN codes, GPS coordinates, or uploaded photos.
- `redactSensitiveText()` normalizes line breaks and strips control characters before redacting sensitive patterns.
- `maskReferenceId()` retains only the last 4 alphanumeric characters of optional docket/receipt numbers.
- `safeHttpsUrl()` enforces credential-free `https:` links matching `ALLOWED_OFFICIAL_HOSTS` or exact subdomains.
- `stripForbiddenKeys()` recursively drops disallowed personal/location keys before persistence and export.
- One-click **Clear Local Data** clears both `localStorage` and in-memory fallback immediately.

## Source Maintenance & Freshness Rules
Every record in `OFFICIAL_SOURCES` stores `authority`, `sourceUrl`, `lastVerifiedDate`, `geography`, `ruleVersion`, `reportedStatus`, `caveat`, and `fallbackChannel`.

Classification priority:
1. Explicit `unavailable` -> **Unavailable (Use Offline Fallback)**
2. Explicit `conflicting` -> **Conflicting Guidance Flagged**
3. Explicit `incomplete`, missing/invalid/future date, or URL failing `safeHttpsUrl()` -> **Incomplete Metadata / Check Needed**
4. Age > 180 days -> **Stale (>180 days)**
5. Age > 90 days -> **Aging (>90 days)**
6. Otherwise -> **Verified Snapshot**

### Maintainer Checklist
1. Re-verify acts, portal URLs, and repair timelines strictly on official government/statutory domains (`.gov.in`, `.nic.in`, or verified ULB hosts such as `kmcgov.in`).
2. Update `lastVerifiedDate`, `ruleVersion`, `caveat`, `fallbackChannel`, and `reportedStatus` in `catalog.js`.
3. Add new hostnames to `ALLOWED_OFFICIAL_HOSTS` in `schema.js` only after confirming official ownership.
4. Flag dual/split ownership (e.g. Delhi MCD vs PWD/NDMC/NHAI, UP Jansunwai vs Nagar Nigams) as `conflicting` rather than guessing a single authority or SLA.
5. Re-run tests, ESLint, security lint, and production build.

## Correction Reporting
Use **5. Tracker & Corrections -> Draft a Source Correction Report (Local Only)** to prepare a redacted report for broken links, outdated dates, conflicting SLA rules, or wrong authority mappings.
- Drafts stay local (`isLocalDraftOnly: true`, `transmitted: false`, `officiallyConfirmed: false`).
- Suggested URLs are validated against `ALLOWED_OFFICIAL_HOSTS`.
- Free-text summaries are auto-redacted before display.

## Verification Commands
```bash
npx vitest run src/features/streetLightingFailureWardSla src/learn/LearnRoutes.test.jsx
npx eslint src/features/streetLightingFailureWardSla src/learn/routes/street-lighting-failure-mapping-ward-sla-monitor.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/streetLightingFailureWardSla src/learn/routes/street-lighting-failure-mapping-ward-sla-monitor.js
npm run build
```
