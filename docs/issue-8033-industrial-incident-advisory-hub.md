# Industrial Incident Public Advisory and Authority Contact Hub (`#8033`)

## Scope & Safety Boundaries

This standalone, multilingual, keyboard-accessible civic information hub is auto-discovered via `src/learn/LearnRoutes.jsx` at:

- **Route:** `/learn/industrial-incident-advisory-hub`
- **Route definition:** [`src/learn/routes/industrial-incident-advisory-hub.js`](../src/learn/routes/industrial-incident-advisory-hub.js)

No pre-existing application files (`src/App.jsx`, `Navbar.jsx`, `Footer.jsx`, `LanguageContext.jsx`, or other industrial-hazard modules) were modified.

### Non-Goals & Prohibited Guidance

- **Not a live government alert desk:** This hub does not fetch live SACHET or district incident feeds, receive incident submissions, dispatch responders, or replace official orders.
- **No chemical-handling, neutralisation, or site-entry instructions:** Public safety guidance is strictly limited to away-from-site personal protective actions sourced from NDMA public guidance. Instructions for handling chemicals, stopping leaks, neutralising substances, administering antidotes, or entering incident sites are explicitly prohibited and tested against automated pattern checks.
- **No invented contacts, hours, or timelines:** District control-room phone numbers, emails, office hours, and response timelines are never fabricated. Where unavailable, the hub directs residents to `112`, SACHET, the State SDMA, and the official IGOD district directory.

## Architecture & Files Added

- `src/learn/routes/industrial-incident-advisory-hub.js` — auto-discovered `/learn` route entry.
- `src/features/industrialIncidentAdvisoryHub/schema.js` — versioned enums, freshness thresholds, ISO-date helpers, and record validators.
- `src/features/industrialIncidentAdvisoryHub/privacy.js` — HTTPS official-domain allowlist, emergency shortcode validation (`112`, `100`, `101`, `108`, `102`), PII/secret redaction (reusing `dataMinimization.js` and `safeContent.js`), CWE-1236 CSV neutralization, public/private record isolation, and prohibited chemical-handling pattern checks.
- `src/features/industrialIncidentAdvisoryHub/translations.js` — plain-language UI translations in English (`en`), Hindi (`hi`), Bengali (`bn`), and Tamil (`ta`), matching `src/utils/languagePreference.js`. Official external portal titles and linked notices remain in English unless officially translated, and this fallback is stated in the UI.
- `src/features/industrialIncidentAdvisoryHub/catalog.js` — official source registry, state/UT authority mappings, NDMA-sourced protective summary, and clearly labeled **illustrative** lifecycle records (active, withdrawn, conflicting, stale, unavailable-source/contact).
- `src/features/industrialIncidentAdvisoryHub/advisoryEngine.js` — pure logic for freshness evaluation, advisory lifecycle precedence, unavailable district contact resolution, filtering, view-state resolution (`normal`, `loading`, `empty`, `stale`, `error`, `unavailable-source`), correction draft validation, formula-safe CSV export, and low-bandwidth plain-text summary generation.
- `src/features/industrialIncidentAdvisoryHub/storage.js` — memory-only default state with optional explicit opt-in `localStorage` (`chs_industrial_incident_hub_8033_v1`) limited strictly to non-sensitive display preferences.
- `src/features/industrialIncidentAdvisoryHub/HubPanels.jsx` — accessible modular UI panels.
- `src/features/industrialIncidentAdvisoryHub/IndustrialIncidentAdvisoryHub.jsx` — main hub container with `HubErrorBoundary`, keyboard tablist (`ArrowLeft`, `ArrowRight`, `Home`, `End`), language switcher, low-bandwidth mode toggle, and offline banner.
- `src/features/industrialIncidentAdvisoryHub/workspace.css` — scoped `.iiah-*` stylesheet reusing `src/index.css` light/dark theme tokens, `prefers-reduced-motion: reduce`, and `@media print`.
- `src/features/industrialIncidentAdvisoryHub/advisoryEngine.test.js`
- `src/features/industrialIncidentAdvisoryHub/IndustrialIncidentAdvisoryHub.test.jsx`
- `src/features/industrialIncidentAdvisoryHub/IndustrialIncidentAdvisoryHub.ssr.test.jsx`

## Source Ownership & Domain Allowlist

Every non-null `url` in `catalog.js` must be credential-free HTTPS on `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`. Primary national authorities include:

| Jurisdiction / Role | Authority | Official Portal |
| --- | --- | --- |
| Emergency access | MHA ERSS (`112`) | `https://www.mha.gov.in/scheme/dial-112-emergency-response-support-system-erss` |
| National CAP alerts | NDMA SACHET | `https://sachet.ndma.gov.in/` |
| Chemical disaster guidelines | NDMA | `https://www.ndma.gov.in/` |
| Disaster management framework | MHA DM Division | `https://ndmindia.mha.gov.in/` |
| Environmental / EPPR Rules, 1996 | MoEFCC / PARIVESH | `https://moef.gov.in/`, `https://parivesh.nic.in/` |
| National pollution control | CPCB | `https://cpcb.gov.in/`, `https://airquality.cpcb.gov.in/` |
| Industrial workplace safety | DGFASLI | `https://dgfasli.gov.in/` |
| District & local directories | NIC IGOD / LGD / India.gov | `https://igod.gov.in/`, `https://lgdirectory.gov.in/`, `https://www.india.gov.in/directory` |
| Regional NCR air authority | CAQM (NCR only) | `https://caqm.nic.in/` |

State/UT entries include verified portals for `DL`, `MH`, `TN`, `GJ`, `UP`, `WB`, `KA`, `HR`, `OD`, `AS`, `KL`, and an explicit `unavailable` entry for `MP` (HTTPS URL unconfirmed and intentionally omitted), plus an `OTHER` fallback.

## Update Process & Freshness Thresholds

Maintainers own catalog updates via pull requests:

1. Open the target official portal directly to confirm HTTPS support, redirects, and jurisdiction scope.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `version`, and `publicationDate` (keep `null` if the page does not state an exact publication date).
3. Record gaps, overlaps, or older verification dates honestly in `verificationStatus` and `conflictOrGapNote`. Do not bump `lastVerifiedDate` without re-checking.
4. Keep withdrawn alerts visible with `status: 'withdrawn'` and `withdrawnDate` so residents can verify superseded forwards.
5. Keep conflicting official updates in `conflictingUpdates[]` side by side without silently selecting a winner.
6. Only add domains to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` after confirming official government/regulator ownership.
7. Bump `CATALOG_VERSION` (and `SCHEMA_VERSION` if persisted preferences change), then re-run verification commands.

Freshness thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):

- `affected_area_notice`: aging > `7d`, stale > `21d`
- `district_contact`: aging > `14d`, stale > `45d`
- `emergency_directory`: aging > `30d`, stale > `90d`
- `alert_portal`: aging > `30d`, stale > `60d`
- `pollution_board`, `state_sdma`: aging > `45d`, stale > `90d`
- `safety_directorate`, `grievance_portal`: aging > `60d`, stale > `120d`
- `statutory_framework`: aging > `120d`, stale > `240d`

## Limitations & Uncertainty

- **No live incident integration:** Users only see clearly labeled illustrative lifecycle examples by default so withdrawn, conflicting, stale, and unavailable-source UX states remain inspectable and testable. Absence of an advisory never confirms an area is safe.
- **District contact coverage:** Individual district control-room landlines and operating hours change frequently and are omitted rather than cached without automated verification.
- **Older repo-verified entries:** `delhi-dish` and `ma-dish` retain their original `2026-07-18` verification date from the existing repository and therefore display honestly as `outdated` / `stale` relative to `2026-12-30`.
- **Ambient AQI context:** `airquality.cpcb.gov.in` readings do not detect or rule out acute chemical releases from a specific facility.
- **Local-only correction drafts:** Correction reports generated in the **Sources & Corrections** tab stay in the browser (`isPublicView: false`, `submittedToServer: false`) and are never sent to a server.

## Verification Commands

```bash
npx vitest run src/features/industrialIncidentAdvisoryHub/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/industrialIncidentAdvisoryHub src/learn/routes/industrial-incident-advisory-hub.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/industrialIncidentAdvisoryHub src/learn/routes/industrial-incident-advisory-hub.js
npm run build
```
