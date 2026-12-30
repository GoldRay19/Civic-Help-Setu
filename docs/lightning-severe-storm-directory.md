# Lightning and severe storm public safety advisory directory (`#8098`)

## Route and Integration

Auto-discovered via `src/learn/LearnRoutes.jsx` with zero modifications to `App.jsx`, `Navbar.jsx`, or existing features:

- **Route:** `/learn/lightning-severe-storm-directory`
- **Route definition:** [`src/learn/routes/lightning-severe-storm-directory.js`](../src/learn/routes/lightning-severe-storm-directory.js)
- **Feature directory:** [`src/features/lightningSevereStormDirectory/`](../src/features/lightningSevereStormDirectory/)
- **Related tool cross-link:** `/learn/lightning-notices` (forwarded school closure/reopening verification)

Reusable Civic Help Setu components and utilities used:
- `StandardPageHeader` (`src/components/common/StandardPageHeader.jsx`)
- `LoadingState`, `EmptyState`, `ErrorState` (`src/components/common/AsyncStatePanel.jsx`)
- `minimizeForExternal`, `stripUrlForSharing` (`src/utils/dataMinimization.js`)
- `safeHttpUrl`, `sanitizePlainText`, `safeTelHref` (`src/utils/safeContent.js`)

## Scope and Limitations

This directory is **not** a live weather forecast, radar stream, SMS/push alert system, or emergency dispatch tool.

- **No implied currency:** An advisory is labeled `[ACTIVE]` (`current`) **only** when it has a credential-free HTTPS URL on `ALLOWED_OFFICIAL_HOSTS`, valid ISO UTC `publishedAt` and `expiresAt` timestamps with `expiresAt > publishedAt` and `now < expiresAt`, an explicit `time_bounded_alert` class, no `cancelled`/`superseded`/`conflicting`/`unavailable` status, and a fresh review date within 30 days.
- **No live district phone or shelter inventory:** District entries list only verified official parent portals and standard national channels (`112`, `011-1078`, and `1070`/`1077` pattern notes). District-specific DEOC landlines, shelter capacities, hours, and step-free access status are intentionally left unpopulated (`null` / `verify_locally`) rather than invented.
- **No backend writes or personal data storage:** Filters, toggles, and the redacted correction draft run strictly in browser memory. Nothing is saved to `localStorage` or transmitted to a server.
- **Low-bandwidth design:** Zero images, maps, web-font imports, or background fetches. Includes a toggleable low-bandwidth mode (also honoring `navigator.connection.saveData` when available) and print stylesheet.

## Source Ownership and Review Process

| Domain | Official owner | Catalog entries |
| --- | --- | --- |
| Nowcasts, Do's & Don'ts, warning legend | India Meteorological Department (`mausam.imd.gov.in`) | `imd-nowcast-gis`, `imd-thunderstorm-dos-donts`, `imd-warning-colour-key` |
| CAP alerts / national control room | NDMA (`sachet.ndma.gov.in`, `ndma.gov.in`) | `ndma-sachet-cap`, `ndma-1078`, `seoc-1070-pattern` |
| Damini lightning app information | IITM Pune / MoES (`www.tropmet.res.in`) | `iitm-damini-lightning-info` |
| Relief norms revision chain | MHA Disaster Management Division (`ndmindia.mha.gov.in`) | `mha-sdrf-severe-weather-norms` (v1 superseded, v2 revised) |
| Pan-India emergency dispatch / portal index | MHA ERSS (`112.gov.in`), NIC (`www.india.gov.in`) | `erss-112`, `deoc-1077-pattern`, `deoc-collectorate` |
| State/UT disaster portals | Respective SDMAs / Relief Departments | `STATE_DIRECTORY` (Madhya Pradesh intentionally marked `unavailable` until HTTPS is verified) |
| Historical dated notice example | Meghalaya Education Department (`meghalaya.gov.in`) | `meghalaya-rain-order-edn-79` (expired June 2022) |

### Editorial Update Procedure

1. **Review cadence:** Re-verify every entry at least every **30 days** (`STALE_REVIEW_DAYS` in `schema.js`) and immediately after reported changes or severe-weather season updates.
2. **Verify source & HTTPS:** Open each official link directly, confirm ownership, check redirects and HTTPS validity, and add new hosts to `ALLOWED_OFFICIAL_HOSTS` only after verifying official `.gov.in` / `.nic.in` / state SDMA ownership.
3. **Preserve revisions:** Never overwrite an issued advisory in place when a warning or norm is amended or cancelled. Append a new entry with the same `id`, `version = previous.version + 1`, the same `jurisdictionCode`, a non-decreasing `publishedAt`, and a `changeNote`. Mark the earlier version `superseded` (or the latest `cancelled`/`conflicting`/`unavailable` as appropriate).
4. **Update timestamps honestly:** Update `lastVerifiedDate` (`YYYY-MM-DD`) and `checkedAt` (`YYYY-MM-DDTHH:mm:ssZ`). Keep `publishedAt` and `expiresAt` as `null` if not directly confirmed from the primary source. A fresh review check never extends an expired alert.
5. **Handle broken sources:** Retain the entry with `status: 'unavailable'` and `sourceUrl: null` so broken links are never exposed to citizens.
6. **Bump catalog version** (`CATALOG_VERSION` in `schema.js`) and re-run verification before opening a PR.

## Automated Verification

```bash
npx vitest run src/features/lightningSevereStormDirectory/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/lightningSevereStormDirectory src/learn/routes/lightning-severe-storm-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/lightningSevereStormDirectory src/learn/routes/lightning-severe-storm-directory.js
npm run build
```
