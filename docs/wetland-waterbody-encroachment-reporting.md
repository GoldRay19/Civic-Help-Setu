# Wetland and Waterbody Encroachment Reporting Workflow (#7318)

## Overview
An independent, responsive, WCAG-accessible civic-information workflow at `/learn/wetland-waterbody-encroachment-reporting` helping residents:
1. Identify competent wetland/waterbody authorities across jurisdictions (national, state/UT, district, municipal/panchayat/revenue, pollution boards, coastal/forest overlaps, RTI, and NGT).
2. Check authoritative map portals (`indianwetlands.in`, `vedas.sac.gov.in`, `bhuvan.nrsc.gov.in`, `indiawris.gov.in`) while preserving map/boundary uncertainty and seasonality caveats.
3. Prepare safe, privacy-preserving evidence checklists tailored to the waterbody type, issue type, and legal/map certainty.
4. Track user-entered observation notes strictly locally (`localStorage` with SSR/memory fallback), preview redacted draft summaries, and export safe JSON/CSV/TXT files.

## Non-Duplication & Zero-Conflict Plugin Layout
Before implementing `#7318`, existing wetland/waterbody modules were checked:
- `/learn/wetland-encroachment-routing-guide` (`#6482`): statutory case status & routing guide.
- `/learn/wetland-boundary-notification-guide` (`#3311`): Brief Documents & citizen boundary objections.
- `/learn/wetland-boundary-notification-hub`: notification version & community comment hub.
- `/community-pond-encroachment` (`#6088`): community pond evidence packet & restoration follow-up.
- `/learn/public-land-encroachment-record-lookup` (`#6953`): general public land record lookup.

This module adds **15 standalone files** under `src/learn/routes/wetland-waterbody-encroachment-reporting.js`, `src/features/wetlandWaterbodyEncroachmentReporting/`, and `docs/wetland-waterbody-encroachment-reporting.md` without modifying `src/App.jsx` or any shared registry file. It cross-links to the companion guides above.

## Architecture
- `src/learn/routes/wetland-waterbody-encroachment-reporting.js`: Auto-discovered Learn route entry.
- `src/features/wetlandWaterbodyEncroachmentReporting/schema.js`: Constants, enums, strict ISO date checks, India-bounded <=3-decimal approximate coordinate validation, and report-entry schema validator (forbids `officiallyConfirmed: true`).
- `src/features/wetlandWaterbodyEncroachmentReporting/privacy.js`: Allowlisted HTTPS official URL validator, automatic redaction (Aadhaar-like, PAN, email, UPI, phone, 4+ decimal GPS, OTP/secret, bank/IFSC, labeled private party names), masked reference validator, control-character scrubber, and CWE-1236 CSV formula neutralization.
- `src/features/wetlandWaterbodyEncroachmentReporting/catalog.js`: Source-linked central/state/UT profiles, waterbody & encroachment taxonomies, official maps/portals, linked rules/fees/deadlines, tailored evidence checklist items, procedure steps, escalation ladder, cross-links, and synthetic illustrative samples (`isIllustrativeSample: true`).
- `src/features/wetlandWaterbodyEncroachmentReporting/engine.js`: Pure logic for freshness evaluation (`verified`, `aging`, `stale`, `expired`, `conflicting`, `missing`, `unavailable`), jurisdiction-aware branching with explicit uncertainty flags, checklist prioritization, rule/fee/deadline linking, filtering, sanitized entry creation, redacted draft generation, and JSON/CSV/TXT exports.
- `src/features/wetlandWaterbodyEncroachmentReporting/storage.js`: Versioned `localStorage` persistence (`chs.wetland_waterbody_encroachment_reporting.v1`) with corrupt-payload recovery and SSR/private-mode memory fallback.
- `src/features/wetlandWaterbodyEncroachmentReporting/translations.js`: Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary.
- `src/features/wetlandWaterbodyEncroachmentReporting/WorkflowPanels.jsx` & `WetlandWaterbodyEncroachmentReporting.jsx` & `workspace.css`: Responsive, keyboard-navigable UI reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).

## Assumptions & Explicit Limitations
- **No government affiliation or live integration**: Civic Help Setu cannot file encroachment complaints, connect to Bhulekh/revenue/FTL APIs, fetch live docket status, determine legality, or guarantee restoration/enforcement outcomes.
- **No invented values**: Municipal/state complaint fees, inspection SLAs, and unverified state-specific portal URLs are explicitly marked `missing` / `varies_by_state` / `unavailable` rather than fabricated.
- **Source verification thresholds** (relative to reference date `2026-12-29`):
  - `<= 90 days`: `verified`
  - `91–180 days`: `aging`
  - `181–365 days`: `stale`
  - `> 365 days`: `expired`
  - Non-HTTPS / unallowlisted URLs or blank records: `missing`
  - Conflicting disclosures or future verification dates: `conflicting`
  - No live API / unreachable integration: `unavailable`
- **Privacy minimization**: Approximate coordinates are optional and capped at 3 decimal places (~110 m). Sensitive patterns are redacted before local persistence and draft preview.

## Source Update Process
1. Open the official portal over HTTPS and confirm it matches `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
2. Verify rule/Gazette version, jurisdiction scope, and published fee/deadline details (if any).
3. Update `sourceUrl`, `ruleVersion`, `lastVerifiedDate` (YYYY-MM-DD), and `catalogStatus` in `catalog.js`.
4. Run the test suite, lint, security lint, and production build before opening a PR.

## Verification Commands
```bash
npx vitest run src/features/wetlandWaterbodyEncroachmentReporting src/learn/LearnRoutes.test.jsx
npx eslint src/features/wetlandWaterbodyEncroachmentReporting src/learn/routes/wetland-waterbody-encroachment-reporting.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/wetlandWaterbodyEncroachmentReporting src/learn/routes/wetland-waterbody-encroachment-reporting.js
npm run build
```
