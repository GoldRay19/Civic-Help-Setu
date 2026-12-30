# Earthquake-Safe Public Building Information & Post-Event Reporting Hub (Issue #8025)

## Overview & Non-Assessment Scope
- **Route:** `/learn/earthquake-safe-public-building-hub`
- **Route definition:** [`src/learn/routes/earthquake-safe-public-building-hub.js`](../src/learn/routes/earthquake-safe-public-building-hub.js) (auto-discovered by `src/learn/LearnRoutes.jsx`)
- **Navigation integration:** [`src/components/Navbar.jsx`](../src/components/Navbar.jsx) and [`src/components/RouteMetadata.jsx`](../src/components/RouteMetadata.jsx)

This hub links residents to official earthquake preparedness guidance, public building safety disclosure availability notes, ownership-based municipal/department inspection channels, and a structured post-event visible-damage observation checklist.

> **Important disclaimer:** This hub is **not a structural assessment** and **cannot certify any building as safe**. It does not inspect buildings, evaluate photographs, dispatch emergency responders (dial **112** directly for life-safety hazards), or transmit/publish resident submissions.

## Architecture
- `src/features/earthquakePublicBuildingHub/schema.js` — enums, location precision levels, damage checklist items, freshness thresholds, tabs, and strict UTC ISO date helpers.
- `src/features/earthquakePublicBuildingHub/privacy.js` — official HTTPS host allowlist (`safeOfficialUrl`), PII/unit-number/PIN/GPS redaction (reusing `src/utils/dataMinimization.js` and `src/utils/safeContent.js`), notice-ref masking, unsafe-entry detection, ~1 km coordinate coarsening, forbidden-key stripping, and CWE-1236 CSV neutralization.
- `src/features/earthquakePublicBuildingHub/catalog.js` — verified official resources (`112.gov.in`, `ndma.gov.in`, `sachet.ndma.gov.in`, `seismo.gov.in`, `nidm.gov.in`, `ndrf.gov.in`, `bis.gov.in`, `vai.bmtpc.org`, `cpwd.gov.in`, `igod.gov.in`, `pgportal.gov.in`, `rtionline.gov.in`, `indiacode.nic.in`, `nalsa.gov.in`, `data.gov.in`, and 14 verified State/UT SDMA portals), preparedness steps, ownership routing profiles, and `SOURCE_OWNERSHIP_METADATA`.
- `src/features/earthquakePublicBuildingHub/hubEngine.js` — pure deterministic functions for freshness classification, filtering, authority routing (including unclear/overlapping ownership), incomplete-submission validation, exact/possible duplicate report detection, and sanitized TXT/CSV/JSON exports.
- `src/features/earthquakePublicBuildingHub/storage.js` — memory-only by default; explicit opt-in `localStorage` persistence with re-sanitization and one-click clear.
- `src/features/earthquakePublicBuildingHub/EarthquakePublicBuildingHub.jsx` & `HubPanels.jsx` — responsive, low-bandwidth, keyboard-accessible tabbed UI reusing `StandardPageHeader` and `AsyncStatePanel`.
- `src/features/earthquakePublicBuildingHub/workspace.css` — theme-aware CSS variables (dark/light), `:focus-visible`, `prefers-reduced-motion`, `forced-colors`, and print styles.

## Source Ownership, Verification Cadence & Update Process
- **Source owner:** Civic Help Setu maintainers (open-source public-information hub — not a government agency or engineering consultancy).
- **Verification cadence:**
  - Emergency & disaster control rooms: re-verify every **60 days** (stale after **120 days**).
  - Public building safety disclosure pointers & portal availability: re-verify every **30 days** (stale after **90 days**).
  - Preparedness guidance, BIS/NBC standards & statutory repositories: re-verify every **90 days** (stale after **180 days**).
  - Re-check BIS immediately whenever IS 1893 or NBC editions are notified or withdrawn.
- **Update process:**
  1. Open each official `.gov.in` / `.nic.in` / statutory URL over HTTPS and confirm content and redirects.
  2. Update `lastVerifiedDate` (`YYYY-MM-DD`), `ruleOrNoticeVersion`, and `gapOrUncertaintyNote` only from primary official notices.
  3. Record withdrawn, superseded, or transitional standards honestly as `conflicting` (for example, BIS withdrew **IS 1893 (Part 1):2025** on **5 March 2026**, restoring **IS 1893 (Part 1):2016**).
  4. Mark missing or unindexed live building-level safety disclosure feeds honestly as `unavailable` — never invent certificates, contacts, availability, or inspection timelines.
  5. Run unit, UI, SSR, ESLint, security lint, and production build checks before merging.

## Core Workflows & Safeguards
- **States supported:** `loading`, `empty` (with filter reset), `stale-data` (and aging/conflicting banners), `error` (with retry and direct official fallback links), and `unavailable-source`.
- **Location precision controls:** `district_only`, `area_ward` (recommended default), `approx_landmark`, and `approx_1km_grid` (optional coordinates rounded to 2 decimal places / ~1.1 km cell; unrounded coordinates are discarded).
- **Privacy minimization:** Drafts stay local (memory-only unless opted in), PII/unit numbers/PINs/raw GPS pasted into notes are redacted, notice references are masked to the last 4 characters, and no public feed of submissions exists.
- **Unclear ownership routing:** Choosing `unclear_unknown` or flagging overlapping jurisdiction routes conservatively to a multi-step authority verification ladder (112 for immediate hazards → exterior noticeboards → Municipal Ward Office / DDMA `1077` / SDMA `1070` → `igod.gov.in` → RTI custody enquiry).
- **Incomplete submission validation:** Missing building type, ownership, state/UT, coarse location, observation date (or future date), checklist confirmation, or safe-exterior confirmation returns accessible field-level errors without saving.
- **Duplicate report detection:** Compares normalized building type, location tokens, observation date (within 1–3 days), checklist overlap, and notes against local drafts to flag `exact` or `possible` duplicates and offer *Update existing local draft*, *Save as separate incident*, or *Keep editing*.

## Limitations
- Does not assess structural integrity, inspect photographs, or certify any building as safe or unsafe.
- Does not dispatch emergency responders or submit reports to government portals.
- Does not index live building-by-building municipal seismic certificates or audit PDFs (marked `unavailable` honestly).
- Does not invent local officer contacts, office availability hours, or inspection turnaround timelines.
- Duplicate detection operates strictly against local drafts stored on the current device (not cross-user server data).

## Verification Commands
```bash
npx vitest run src/features/earthquakePublicBuildingHub src/learn/LearnRoutes.test.jsx src/components/Navbar.test.jsx src/components/RouteMetadata.test.js
npx eslint src/features/earthquakePublicBuildingHub src/learn/routes/earthquake-safe-public-building-hub.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npm run lint:security
npm run build
```
