# Building Collapse Public Assistance & Relief Coordination Directory (`#8036`)

## Scope & Non-Goals

This standalone, low-bandwidth civic directory is registered via `src/learn/LearnRoutes.jsx` and linked in the site navigation drawer (`EXPLORE_LINKS`):

- **Route:** `/learn/building-collapse-public-assistance-directory`
- **Route definition:** [`src/learn/routes/building-collapse-public-assistance-directory.js`](../src/learn/routes/building-collapse-public-assistance-directory.js)

It covers five categories of public assistance for building-collapse incidents:

1. **Emergency Control Rooms** (ERSS `112`, NDMA Control Room, NDRF HQ Control Room, MHA NDM India, Sachet CAP, State SDMA `1070`, District DDMA `1077`, and verified state portals).
2. **Public Hospitals & Medical** (`108` ambulance / `101` fire via `112`, eRaktKosh blood bank portal, ORS government hospital OPD portal, National Health Portal, plus an honest unavailable placeholder for live trauma bed feeds).
3. **Relief Desks** (District Collector / DDMA desk routing, Urban Local Body / Section 41A UDMA transition routing, and a visibly flagged outdated 2015–20 SDRF reference warning).
4. **Temporary Shelters** (honest unavailable-source notice explaining live collapse shelter addresses and bed counts are not invented or indexed, plus a shelter safety/accessibility verification checklist).
5. **Family Assistance Channels** (Mission Vatsalya / TrackChild / Khoya-Paya + Child Helpline `1098`, Women Helpline `181`, Elder Line `14567`, Tele-MANAS `14416`, and NALSA free legal aid).

### Explicit Non-Goals

- Not a government agency, emergency dispatch system, or live incident command dashboard.
- Does **not** encourage entering damaged or unstable structures or interfering with responders.
- Does **not** collect, store, or publish victim names, missing-person photos, or unverified casualty counts.
- Does **not** invent street addresses, phone numbers, shelter capacities, hospital bed counts, or response timelines.

## Confirmed Official Services vs. Community-Submitted Leads

- **Confirmed official records** (`tier: 'official_confirmed'` / `'official_routing_guidance'`) appear on the **Official Directory** tab and are verified against allowlisted credential-free HTTPS domains (`ALLOWED_OFFICIAL_HOSTS` in `privacy.js`).
- **Community-submitted leads** (`tier: 'community_lead'`) live on a separate **Community Leads (Unverified)** tab, stay browser-local (memory-only unless the user opts in), are never counted as confirmed official services, and are excluded from downloadable contact sheets unless explicitly opted in (prefixed `[UNVERIFIED LEAD]`).

## Source Ownership, Verification Cadence & Update Process

- **Owner:** Civic Help Setu open-source maintainers (independent public-information aid).
- **Authority note:** Individual states, districts, and municipal corporations own their operational control rooms, relief desks, hospitals, and shelters.

### Staleness Thresholds (`STALENESS_THRESHOLDS_DAYS` in `schema.js`)

| Record Type | Aging Warning | Stale Flag |
| --- | ---: | ---: |
| Temporary shelters | > 1 day | > 3 days |
| Community-submitted leads | > 1 day | > 2 days |
| Relief desks | > 3 days | > 7 days |
| Public hospitals & medical | > 30 days | > 90 days |
| Emergency control rooms | > 45 days | > 90 days |
| Family assistance channels | > 45 days | > 90 days |
| Historical / superseded references | > 90 days | > 180 days |

Locations marked `relocated` or `closed` are immediately flagged `stale`, regardless of date. Missing or future verification dates are flagged `unverified_date` and treated as stale.

### Maintainer Update Process

1. Open the target official portal directly over HTTPS and confirm redirects, phone numbers, email addresses, and operational hours.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `publicationDate` (only when confirmed on the primary circular).
3. If HTTPS is unconfirmed or a live feed does not exist, set `sourceUrl: null`, `lastVerifiedDate: null`, `verificationStatus: 'unavailable'`, and explain the gap in `gapOrUncertaintyNote` (example: Madhya Pradesh SDMA portal).
4. Add any new host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
5. Bump `CATALOG_VERSION` in `schema.js`, keep superseded notices visibly marked `outdated` instead of silently showing stale rules, and run verification checks below.

## Duplicate Detection & Privacy Safeguards

- **Duplicate detection (`detectDuplicateListings`):** Checks exact record IDs, matching non-shortcode phone numbers (pan-India shared routing codes `112`, `1070`, `1077`, `108`, `101`, `1098`, `181` are ignored on unrelated multi-tier entries), identical normalized names in the same category and overlapping jurisdiction, fuzzy token overlap (`>= 75%`), matching category + URL for similar/cross-tier records, and cross-tier matches (community lead duplicating an official service).
- **Privacy & safety screening (`privacy.js`):** Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`. Redacts OTP/PIN/passwords, UPI, IFSC, ABHA, Aadhaar/VID, PAN, emails, personal phone numbers in notes, GPS coordinates, and labeled names. Blocks community leads containing victim identities or unverified casualty counts, and warns on wording encouraging entry into damaged structures or responder interference.
- **Storage (`storage.js`):** Memory-only by default. Explicit opt-in saves only allowlisted non-sensitive filters and redacted leads under `chs_building_collapse_directory_8036_v1`, with graceful recovery from corrupt JSON, schema mismatch, blocked storage, and `QuotaExceededError`.
- **Contact-sheet exports:** Downloadable `.txt` (low-bandwidth offline view), `.csv` (CWE-1236 formula-injection neutralized via `escapeCsvCell`), `.json` (structured public-safe snapshot), and print stylesheet (`@media print`).

## Required UI States

1. **Loading:** Shown via shared `LoadingState` during async refreshes (`loadDirectory`).
2. **Empty:** Shown via shared `EmptyState` when filters match zero records (or when no local community leads exist), with one-click filter reset.
3. **Stale-data:** Prominent warning banner and per-card badges for outdated, relocated, closed, missing/future-date, or threshold-expired entries (also embedded in downloadable contact sheets).
4. **Error:** Shown via shared `ErrorState` with sanitized error message, retry button, and offline emergency fallback (`112`, `108`, `101`, `1070`, `1077`).
5. **Unavailable-source:** Shown both at record level (for live shelter addresses, trauma bed feeds, and unconfirmed HTTPS portals) and at page level when `loadDirectory` returns `{ status: 'unavailable' }`.

## Limitations

- Does not dispatch rescue, police, fire, or medical teams.
- Does not ingest live municipal shelter rosters, occupancy numbers, or hospital trauma bed feeds.
- Local community leads stay inside the user's browser and are not moderated centrally or synced across devices.
- Official portal URLs and helpline routing can change during emergencies.

## Verification Commands

```bash
npx vitest run src/features/buildingCollapseDirectory/ src/learn/LearnRoutes.test.jsx src/components/Navbar.test.jsx
npx eslint src/features/buildingCollapseDirectory src/learn/routes/building-collapse-public-assistance-directory.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/buildingCollapseDirectory src/learn/routes/building-collapse-public-assistance-directory.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npm run build
```
