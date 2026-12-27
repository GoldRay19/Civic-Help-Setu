# Public Archaeological Monument Conservation Work Notice and Visitor Impact Tracker

Issue: `#6212`  
Route: `/learn/monument-conservation-tracker`

## Overview & File Isolation

This feature is registered automatically via `src/learn/routes/monument-conservation-tracker.js`, which `src/learn/LearnRoutes.jsx` discovers with `import.meta.glob('./routes/*.js')`. Zero shared routing, navigation, or catalog files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`) are modified.

Shared UI components reused:
- `LoadingState`, `EmptyState`, and `ErrorState` from `src/components/common/AsyncStatePanel.jsx`
- Theme and spacing CSS custom properties from `src/index.css`

Module layout under `src/features/monumentConservationTracker/`:
- `schema.js` — Explicit data schema, jurisdiction rules (ASI Central, State Archaeology, Municipal Heritage, Multi-Agency), UTC date parsing and effective-window / freshness boundary evaluators, HTTPS URL validation, monument-security guard (theft/vandalism prevention), and PII redaction.
- `catalog.js` — Reference dataset covering phased restoration notices, emergency structural advisories (with unpublished reopening date), multi-agency conflicting notices, duplicate monument names (`Royal Stepwell` in Dausa vs Patan), superseded/withdrawn notices, stale verification, and unavailable source PDFs.
- `i18n.js` — Multilingual heritage terminology, status labels, tab labels, and pre-visit checklists in English (`en`), Hindi (`hi`), and Marathi (`mr`), keeping official legal notice text in its original published source language.
- `trackerService.js` — Async source loader (supporting normal, error, and unavailable states), directory enrichment & duplicate-name detection, multi-facet filtering, chronological amendment timeline builder, zone-aware multi-agency authority contact router, signage report validation, printable school/tour group update generator, and formula-safe CSV exporter.
- `storage.js` — SSR-safe `localStorage` persistence (`civic_setu_monument_conservation_tracker_v1`) for UI language and locally drafted reports (nothing transmitted externally).
- `MonumentConservationTracker.jsx` — Accessible React workspace with keyboard-navigable tabs, live-region status updates, separated official vs editorial layers, emergency advisory separation, printable visit sheet, and signage report drafting.
- `tracker.css` — Responsive styles (360px+ mobile, dark/light theme token compatible) and `@media print` rules without `document.write()` or unsafe DOM APIs.

## Configuration & Data Provenance

- **Reference fixtures**: Consistent with Civic-Help-Setu's `/learn` section, records in `catalog.js` are clearly marked as illustrative reference fixtures (`isReferenceFixture: true`) modeled on public Indian heritage notice formats. They do not represent live closure guarantees.
- **Explicit data fields**: Every notice carries `jurisdiction`, `authorityId`, `documentRef`, `sourceUrl`, `publicationDate`, `effectiveDate`, `expectedReopeningDate` (or `null`), and `lastVerifiedDate` (or `null`).
- **Source vs editorial separation**: Official notice metadata/text lives in `officialRecord` (`layer: 'official_record'`), while plain-language explanations and diversion summaries live in `editorialExplanation` (`layer: 'editorial_explanation'`).
- **No fabricated contacts or rules**: Personal phone numbers and emails are intentionally omitted (`null`). Authority routing always links to verified official HTTPS portals (`.gov.in` / `.nic.in`) and displays the contact verification date. Missing tender URLs or reopening dates render explicitly as `"No public tender/work-order link published"` / `"Not officially published"`.

## Updating Sources & Manual Review Responsibilities

When updating or replacing fixture records with verified notices:
1. Confirm the monument identifier (`ASI-XX-NNN`, `SMA-XX-NNN`, `MUN-XX-NNN`) and check for duplicate names in other districts/states.
2. Record exact `publicationDate`, `effectiveDate`, `expectedReopeningDate` (leave `null` if unpublished), and `lastVerifiedDate` in `YYYY-MM-DD` format.
3. Attach canonical HTTPS `.gov.in` or `.nic.in` URLs for the notice and public tender/work-order where available.
4. Preserve amendment history by keeping superseded orders in `catalog.js` with `accessStatus: 'superseded'` and `supersededByNoticeId`, and linking the replacement with `supersedesNoticeId` / `amendsNoticeId`.
5. Keep withdrawn orders with `accessStatus: 'withdrawn'` and `withdrawalReason`.
6. Review stale thresholds:
   - Routine ASI Central / State Archaeology notices: stale after **90 days**.
   - Municipal Heritage / Multi-Agency notices: stale after **60 days**.
   - Emergency Structural Advisories: stale after **30 days**.
7. If two agencies publish conflicting notices on a multi-agency site, link both via `conflictsWithNoticeId` so visitors see the conflict warning rather than one notice silently hiding the other.
8. Run manual verification before every release: confirm official links resolve, no sensitive site-security language appears, and institutional contact verification dates remain current.

## Privacy & Heritage-Security Safeguards

- **Theft / vandalism prevention**: `detectSensitiveSecurityDetails()` blocks submission or validation of text mentioning CCTV blind spots, alarm/lock/key codes, guard shift/patrol timings, artifact vault/storage locations, perimeter breach gaps, detachable carvings, or precise sensitive GPS coordinates (`lat, lon` with 5+ decimals).
- **Visitor privacy**: `redactPersonalInfo()` automatically redacts Aadhaar numbers, PAN IDs, emails, Indian mobile numbers, and residential door/flat numbers before saving local drafts.
- **Safe exports & printing**: CSV export escapes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`). Printable visit sheets render safely via React and `window.print()` with `@media print` CSS (no `document.write()` or raw HTML injection).
- **Local-only drafts**: Signage issue reports are stored strictly in browser `localStorage` and are never sent to external servers.

## Verification

```bash
npx vitest run src/features/monumentConservationTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/monumentConservationTracker src/learn/routes/monument-conservation-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/monumentConservationTracker src/learn/routes/monument-conservation-tracker.js
npm run build
```

## Maintenance Expectations

- Re-verify `DATASET_METADATA.lastCatalogReviewDate` on a 30-day review cadence.
- Re-check emergency structural advisories every 30 days until superseded by an official clearance or reopening notice.
- When `sourceStatus` becomes `unavailable`, keep the record visible with `accessStatus: 'unconfirmed'` rather than silently deleting it or guessing access status.
