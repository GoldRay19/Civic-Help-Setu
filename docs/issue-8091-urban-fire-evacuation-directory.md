# Urban Fire Incident Public Evacuation Information and Authority Directory (`#8091`)

## Overview & Route

This standalone, low-bandwidth civic guide is auto-discovered through `src/learn/LearnRoutes.jsx` with **zero edits** to `src/App.jsx`, `Navbar.jsx`, or other shared shell files:

- **Route:** `/learn/urban-fire-evacuation-directory-8091`
- **Route registration:** [`src/learn/routes/urban-fire-evacuation-directory-8091.js`](../src/learn/routes/urban-fire-evacuation-directory-8091.js)

It is an **independent public information guide**, not a government portal, emergency dispatch service, or live incident feed. In an active fire emergency, dial **112** (ERSS) or **101** (Fire Brigade) and **108** (Emergency Ambulance).

## Files Added

- `src/learn/routes/urban-fire-evacuation-directory-8091.js`
- `src/features/urbanFireEvacuationDirectory8091/schema.js`
- `src/features/urbanFireEvacuationDirectory8091/privacy.js`
- `src/features/urbanFireEvacuationDirectory8091/catalog.js`
- `src/features/urbanFireEvacuationDirectory8091/translations.js`
- `src/features/urbanFireEvacuationDirectory8091/engine.js`
- `src/features/urbanFireEvacuationDirectory8091/storage.js`
- `src/features/urbanFireEvacuationDirectory8091/DirectoryPanels.jsx`
- `src/features/urbanFireEvacuationDirectory8091/UrbanFireEvacuationDirectory8091.jsx`
- `src/features/urbanFireEvacuationDirectory8091/workspace.css`
- `src/features/urbanFireEvacuationDirectory8091/engineAndSafety.test.js`
- `src/features/urbanFireEvacuationDirectory8091/UrbanFireEvacuationDirectory8091.test.jsx`
- `src/features/urbanFireEvacuationDirectory8091/UrbanFireEvacuationDirectory8091.ssr.test.jsx`
- `docs/issue-8091-urban-fire-evacuation-directory.md`

## Reused Civic Help Setu Components & Helpers

- `src/components/common/StandardPageHeader.jsx` (unified accessible heading + breadcrumb header)
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState`)
- `src/utils/dataMinimization.js` (`minimizeForExternal`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `safeTelHref`, `sanitizePlainText`)
- `src/utils/languagePreference.js` (`SUPPORTED_LANGUAGES`: `en`, `hi`, `bn`, `ta`)
- Repository CSS custom properties (`--bg-main`, `--bg-card`, `--bg-tag`, `--text-primary`, `--text-secondary`, `--accent-main`, `--focus-ring`, `--border-main`) supporting dark and `[data-theme="light"]` themes.

## Safety Boundaries & Data Integrity

1. **Emergency vs. preparedness separation:** Active evacuation instructions and official incident advisories sit in Tab 1 (`Emergency & Advisories`), clearly isolated from `Hospitals & Relief` and `General Preparedness`.
2. **No unverified incidents or invented contacts:** `DEFAULT_VERIFIED_ADVISORIES` is intentionally empty because no live CAP feed is connected. District-level entries without verified direct numbers transparently show a **missing district contact** warning and fall back to **112 / 101 / 108 / 1077** and the State/UT portal. Hospital listings link strictly to official directories (`abdm.gov.in`, `nhp.gov.in`, `ors.gov.in`, `pmjay.gov.in`) without inventing local hospital names or bed availability.
3. **No firefighting tactics or entry encouragement:** `detectFirefightingOrEntryHazard()` blocks suppression tactics, elevator/lift use recommendations, and building entry/re-entry encouragement while allowing negated official warnings (for example, "Never re-enter an affected building").
4. **No operational responder metadata:** `detectOperationalResponderInfo()` blocks radio frequencies, callsigns, shift rosters, apparatus/hydrant operational metrics, access/keybox codes, and exact GPS coordinates.
5. **Advisory deduplication & freshness checks:** `deduplicateAdvisories()` collapses duplicates by canonical `noticeId` or normalized `(stateCode, districtId, sourceHost, title, issuedDate)` fingerprint while keeping the newest verified notice. `evaluateFreshness()` flags `fresh`, `aging`, `stale`, `expired`, and `unverified` entries using per-source-type thresholds (`incident_advisory` ages after 1 day, becomes stale at 2 days, expires at 7 days).
6. **Privacy minimization & offline cards:** Zero backend submission and zero PII input collection. Offline contact card preferences stay in session memory by default; enabling opt-in saves only allowlisted non-sensitive fields (`schemaVersion`, `consentToStoreLocally`, `stateCode`, `districtId`, `language`, `savedAt`) under `chs_urban_fire_evac_8091_v1`. Printable via CSS `@media print` and downloadable as plain-text `.txt` (neutralized against formula prefixes).

## Source Ownership, Update Process & Limitations

- **Source owner:** Civic Help Setu maintainers (public-source directory review).
- **Update process:**
  1. Open each portal URL directly and verify HTTPS support, redirect destination, and owning authority.
  2. Update `lastVerifiedDate` (`YYYY-MM-DD`) and `CATALOG_VERSION` in `catalog.js` and `schema.js`.
  3. Record partial coverage or unconfirmed HTTPS links honestly (`firePortalUrl: null` / `reliefPortalUrl: null` with status `unavailable`).
  4. Add new hostnames to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after confirming official government ownership.
  5. Re-run the verification commands below before merging.
- **Known limitations:**
  - No live CAP/Sachet or municipal fire-dispatch integration; users must check `https://sachet.ndma.gov.in/` directly for active incident notices.
  - District-level fire-station direct telephone numbers and live hospital bed/burn-unit availability are not indexed offline.
  - Translations (`en`, `hi`, `bn`, `ta`) cover core plain-language summaries and UI navigation; official authority names and URLs remain in English to avoid altering canonical references.
  - Local `Rajasthan` fire portal URL and `Madhya Pradesh`, `Haryana`, and `Telangana` standalone state relief portal URLs are unconfirmed/unavailable in this catalog and fall back to `112` / `101` / `1077` / `https://www.india.gov.in/`.

## Verification Commands

```bash
npx vitest run src/features/urbanFireEvacuationDirectory8091/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanFireEvacuationDirectory8091 src/learn/routes/urban-fire-evacuation-directory-8091.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/urbanFireEvacuationDirectory8091 src/learn/routes/urban-fire-evacuation-directory-8091.js
npm run build
```
