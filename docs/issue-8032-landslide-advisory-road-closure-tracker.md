# Landslide Advisory & Road Closure Public Information Tracker (`#8032`)

## Overview & Integration

- **Route:** `/learn/landslide-advisory-road-closure-tracker`
- **Route definition:** [`src/learn/routes/landslide-advisory-road-closure-tracker.js`](../src/learn/routes/landslide-advisory-road-closure-tracker.js) (auto-discovered by `src/learn/LearnRoutes.jsx`)
- **Navigation & metadata:** Linked in `EXPLORE_LINKS` in [`src/components/Navbar.jsx`](../src/components/Navbar.jsx) and registered in [`src/components/RouteMetadata.jsx`](../src/components/RouteMetadata.jsx)
- **Feature directory:** [`src/features/landslideAdvisoryTracker/`](../src/features/landslideAdvisoryTracker/)
  - `schema.js` — constants, staleness thresholds, strict ISO date/timestamp parsers, and validators for official sources, notices, time-bounded authority drafts, and resident flags.
  - `privacy.js` — allowlisted official HTTPS hosts, PII/secret/vehicle-plate/coordinate redaction, victim/casualty blocking, hazard-prediction & unverified-route guards, safe `tel:`/`mailto:`/`https:` helpers, and CWE-1236 CSV neutralization.
  - `catalog.js` — verified official national/state/district `.gov.in` & `.nic.in` sources, statutory pan-India emergency/control-room shortcodes (`112`, `1070`, `1077`, `108`, `101`, `14416`), honest `unavailable` live-shelter placeholder, illustrative demo advisories/closures (fresh, stale/expired, conflicting, superseded, unavailable), and plain-language glossary.
  - `trackerEngine.js` — pure freshness & time-bound expiry evaluation, automatic district/corridor conflict detection, accessible plain-language alert summary builder, time-bounded notice publishing (local demo with preserved version history), segregated resident flagging with duplicate detection, and low-bandwidth `.txt`/`.csv`/`.json` export builders.
  - `storage.js` — memory-only by default with explicit opt-in persistence for non-sensitive filters, low-bandwidth mode, redacted resident flags, and local demo drafts; recovers cleanly from corrupt JSON, schema mismatch, blocked storage, and `QuotaExceededError`.
  - `TrackerPanels.jsx` & `LandslideAdvisoryTracker.jsx` — accessible, responsive workspace reusing `StandardPageHeader`, `LoadingState`, `EmptyState`, and `ErrorState`.
  - `workspace.css` — theme-aware CSS using global Civic Help Setu tokens, Low-Bandwidth Compact Mode, non-color-only badges, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

> Note: The earlier restoration notice tracker at `/learn/landslide-road-closure-tracker` (`#6488`) was left untouched.

## Safety & Scope Guardrails

1. **No hazard predictions:** Does not compute landslide probability, slope-failure risk scores, or forecasts. Wording proposing predictions is blocked in both publishing and flagging forms.
2. **No routes from unverified observations:** Never recommends shortcuts, detours, or bypasses from unverified notices or resident notes.
3. **No invented contacts, availability, or timelines:** Only verified statutory shortcodes, repo-verified national HQ control-room numbers (`NDMA`, `NDRF`), and official portal links are included. District-specific relief camp locations, bed counts, and reopening ETAs remain honestly marked `unavailable`.
4. **Minimal personal data:** Resident flags contain no name/email/phone/ID fields, auto-redact pasted sensitive identifiers (phone, email, OTP, password, UPI, IFSC, payment card, ABHA, Aadhaar, PAN, driving licence, vehicle plate, coordinates), block victim identities / unverified casualty counts, stay memory-only by default, and are excluded from public `.txt`/`.csv`/`.json` exports.

## Source Ownership & Update Process

- **Owner:** Civic Help Setu open-source maintainers (independent civic-information aid — **not** a government agency, dispatch desk, or meteorological body).
- **Verification cadence:**
  - Active landslide advisories: re-verify every 12h (stale after 48h or once `validUntil` passes).
  - Active road closures: re-verify every 24h (stale after 72h or once `validUntil` passes).
  - Control rooms & emergency helplines: re-verify every 45–90 days.
  - Relief guidance references: re-verify every 7–30 days.
  - Static official source portals: re-verify every 90–180 days.
- **Update steps:**
  1. Open each authoritative `.gov.in` / `.nic.in` HTTPS portal directly and confirm URL reachability, jurisdiction, and notice dates.
  2. Update `lastVerifiedDate` / `lastVerifiedAt`, `effectiveFrom`, and `validUntil` only from the issuing authority bulletin.
  3. Supersede replaced notices instead of overwriting prior history so earlier versions stay traceable.
  4. When a district portal or live camp/road feed is unconfirmed or unreachable, set `sourceUrl: null`, `lastVerifiedAt: null`, and `verificationStatus: 'unavailable'` with an explicit `uncertaintyNote`.
  5. Add any new host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership, then run the verification commands below.

## UI States Covered

- **Loading:** Shared `LoadingState` during async refreshes (`loadTracker`).
- **Empty:** Shared `EmptyState` with filter reset when no notices or control-room records match.
- **Stale-data:** Top stale/expired warning banner plus per-card badges for expired `validUntil`, threshold-expired timestamps, missing timestamps, and future timestamps.
- **Conflicting advisories:** Automatic detection across active notices sharing the same district and corridor, with banner alert, per-card warning, and conflict filter.
- **Error:** Shared `ErrorState` with retry button and offline emergency dial fallback (`112`, `1070`, `1077`).
- **Unavailable-source:** Both page-level (`initialStatus="unavailable"` / `{ status: 'unavailable' }`) and record-level (`cls-as-dmh-unavailable`, `shelter-live-unavailable`, `src-as-dima-hasao-unavailable`).

## Limitations

- No live government API, GIS sensor feed, or real-time highway feed is connected.
- Authority notice publishing in this browser is a **local client-side demonstration** (max 90-day time-bounded window); production authority publishing requires an authenticated server-side backend.
- Resident flags stay local to the user browser (opt-in persistence only), are not centrally moderated, and never alter official notice status automatically.
- Telecom routing for `1070`/`1077`/`108`/`101` varies by state and network conditions during emergencies.

## Verification Commands

```bash
npx vitest run src/features/landslideAdvisoryTracker/ src/learn/LearnRoutes.test.jsx src/components/Navbar.test.jsx src/components/RouteMetadata.test.js
npx eslint src/features/landslideAdvisoryTracker src/learn/routes/landslide-advisory-road-closure-tracker.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/landslideAdvisoryTracker src/learn/routes/landslide-advisory-road-closure-tracker.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npm run build
```
