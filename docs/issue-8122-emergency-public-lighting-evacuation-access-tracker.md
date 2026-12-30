# Emergency Public Lighting Failure & Evacuation Access Complaint Tracker (`#8122`)

## Purpose & Non-Goals

This standalone, low-bandwidth, privacy-minimized civic workspace helps residents prepare and track reports for failed streetlights and lighting outages affecting evacuation routes, transit stops, relief shelters, and designated emergency facilities.

- **Route:** `/learn/emergency-public-lighting-evacuation-access-tracker`
- **Auto-discovery entry:** [`src/learn/routes/emergency-public-lighting-evacuation-access-tracker.js`](../src/learn/routes/emergency-public-lighting-evacuation-access-tracker.js)
- **Zero edits to pre-existing files** (`App.jsx`, `Navbar.jsx`, and existing streetlight modules remain untouched).

It is strictly an **independent civic information and preparation tool**. It is **not** a government service, does **not** dispatch emergency crews, does **not** submit complaints to government portals, does **not** connect to live municipal/utility status feeds, and does **not** invent repair deadlines or unverified contact numbers.

## Key Capabilities & Reusable Architecture

Reuses existing Civic Help Setu components and utilities:
- `src/components/common/StandardPageHeader.jsx` (consistent breadcrumb, eyebrow, heading hierarchy, and theme styling)
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
- `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `sanitizePlainText`)

Implemented states and workflows:
- **Approximate-location reporting:** Coarse ward/sector/block, public landmark, and optional painted pole/feeder stencil code only. Exact decimal or degree GPS coordinates, personal identifiers, and disallowed upload/location keys are blocked or stripped.
- **Authority & utility routing:** Covers national baseline, Chennai (GCC), Mumbai (BMC/MCGM), Delhi (MCD — flagged `conflicting` for split road ownership), Bengaluru (BBMP), Kolkata (KMC), Uttar Pradesh (Jansunwai — flagged `conflicting`), and an honest `other_state_ut` fallback. Includes Indian Railways (`RailMadad`, helpline `139`), NHAI, State PWD, DISCOM (`1912` — marked "confirm availability in your state"), shelter/DDMA nodal guidance, and `unknown_unclear` verification steps.
- **Local duplicate grouping:** Deterministically groups repeated reports within the same jurisdiction by normalized pole stencil ID or coarse-zone + landmark token overlap. Clearly disclosed as local-only grouping (never merges official agency tickets).
- **Official status follow-up & stale work-status flags:** Distinguishes `LOCAL DRAFT` from self-reported official statuses (`acknowledged`, `assigned`, `transferred_ownership_review`, `work_in_progress`, `closed_unverified_fix`, `reopened_repeat_outage`, `verified_lit_by_resident`, `source_unavailable`). Surfaces stale-work review flags after **7 days** (emergency/evacuation), **10 days** (transit), or **14 days** (general access) — explicitly labeled as **follow-up reminder heuristics, NOT published government repair deadlines**.
- **Explicit UI states:** `loading`, `empty`, `stale-data`, `error` (including React ErrorBoundary recovery), and `unavailable-source` (live municipal pole registries, shelter lighting telemetry, and crew ETAs marked unavailable).
- **Accessibility & low-bandwidth design:** Keyboard-navigable tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), skip link, `>= 44px` tap targets, mobile-first single-column layout, light/dark theme tokens, `forced-colors` support, zero map tiles, zero media uploads, and zero third-party requests.

## Files Added

- `src/learn/routes/emergency-public-lighting-evacuation-access-tracker.js`
- `src/features/emergencyPublicLightingTracker/sources.js`
- `src/features/emergencyPublicLightingTracker/privacy.js`
- `src/features/emergencyPublicLightingTracker/schema.js`
- `src/features/emergencyPublicLightingTracker/engine.js`
- `src/features/emergencyPublicLightingTracker/storage.js`
- `src/features/emergencyPublicLightingTracker/TrackerPanels.jsx`
- `src/features/emergencyPublicLightingTracker/EmergencyPublicLightingTracker.jsx`
- `src/features/emergencyPublicLightingTracker/workspace.css`
- `src/features/emergencyPublicLightingTracker/engineAndPrivacy.test.js`
- `src/features/emergencyPublicLightingTracker/EmergencyPublicLightingTracker.test.jsx`
- `src/features/emergencyPublicLightingTracker/EmergencyPublicLightingTracker.ssr.test.jsx`
- `docs/issue-8122-emergency-public-lighting-evacuation-access-tracker.md`

## Data Minimization & Privacy Safeguards

- **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only allowlisted, redacted non-sensitive fields under `chs_emergency_lighting_tracker_8122_v1`.
- **Resilient storage recovery:** Corrupted JSON, schema mismatches, blocked storage, and `QuotaExceededError` fall back cleanly to memory-only mode with a visible notice.
- **No media/EXIF/GPS:** Disallowed keys (`photo`, `file`, `exif`, `gps`, `latitude`, `longitude`, etc.) are stripped on load/save, and decimal/degree coordinate pairs are rejected during validation.
- **Masked references:** Official receipt hints keep only the last 4 alphanumeric characters (e.g., `****4821`).
- **Export safety:** Private JSON packets and correction drafts carry `isPublicView: false`; public source CSV exports neutralize leading spreadsheet formula characters (`=`, `+`, `-`, `@`, `\t`, `\r` — CWE-1236) and reject non-public or unallowlisted records.

## Source Ownership, Freshness & Update Process

All external links are restricted to credential-free HTTPS URLs on `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.

- **Freshness thresholds:** Sources age at `> 90` days and auto-downgrade to `stale` at `> 180` days.
- **Deadline rule:** `publishedRepairDeadline` remains `null` unless backed by an allowlisted HTTPS `deadlineSourceUrl` and valid `deadlineVerifiedDate`. `validateJurisdictionProfile()` enforces this invariant in automated tests.
- **Provenance honesty:** Repository-carried municipal URLs keep `lastVerifiedDate: '2026-12-25'`; newly verified central/safety/transit sources in this task carry `'2026-12-30'`. `publicationDate` stays `null` wherever a primary circular date is not pinned.
- **Synthetic demo records:** Sample entries covering repeat reports, unclear ownership, stale work statuses, and unavailable live tracking carry `dataKind: 'illustrative_demo'`.

### Maintainer Update Procedure

1. Re-verify each official portal directly (confirm HTTPS, redirects, active helpline numbers, and road/shelter jurisdiction scope).
2. Update `lastVerifiedDate` (`YYYY-MM-DD`) and `ruleVersion` in `sources.js`; only set `publicationDate` when confirmed on the primary document.
3. Only populate `publishedRepairDeadline` if an official published SLA document URL and verification date are attached.
4. Add any new official domain to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying government ownership.
5. Bump `catalogVersion` (and `schemaVersion` if persisted report shape changes) and re-run the verification commands below.

## Known Limitations

- No live API connection to ULB, DISCOM, NHAI, PWD, DDMA, or Indian Railways ticket databases.
- Coverage beyond the mapped metro/state portals falls back to the National Portal of India directory (`other_state_ut`).
- Duplicate grouping runs locally in the browser and does not merge external tickets.
- Only verified English UI copy is included in this version; additional languages should be reviewed by native speakers before addition.

## Verification Commands

```bash
npx vitest run src/features/emergencyPublicLightingTracker/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyPublicLightingTracker src/learn/routes/emergency-public-lighting-evacuation-access-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyPublicLightingTracker src/learn/routes/emergency-public-lighting-evacuation-access-tracker.js
npm run build
```
