# Public Drinking Water Contamination Advisory & Testing Authority Navigator (`#8094`)

## Purpose & Scope

This module provides a responsive, plain-language, keyboard-accessible civic navigator for:

1. **Drinking-water contamination advisory tracking & verification** — displaying affected jurisdiction, locality boundary, issuing authority, publication timestamp (with explicit timezone), revision status (`active`, `revised`, `superseded`, `withdrawn`, `conflicting`, `missing_locality`, `stale`, `unavailable`), and maintainer verification date.
2. **Public laboratory & testing authority pathways** — rural JJM-WQMIS/district labs, municipal/state utility labs, NABL-accredited lab directory, and BIS/CPCB reference portals.
3. **Water-supply authority contacts & complaint procedures** — strictly boundary-scoped lookup (never applying one city's helpline to another locality) and step-by-step escalation from local utility to district office and CPGRAMS/SPCB.
4. **Authoritative update verification & plain-language glossary** — explains how residents locate official notices without offering unsupported health or water-treatment instructions.
5. **Accessible discrepancy reporting & source freshness registry** — session-only, automatically redacted issue draft generator (never transmitted externally) plus filterable source table.

## Integration & File Structure

Uses the repository's auto-discovered `/learn` route registry so `src/App.jsx` and `src/components/Navbar.jsx` remain untouched and conflict-free:

- **Route registry:** [`src/learn/routes/drinking-water-contamination-advisory-navigator.js`](../src/learn/routes/drinking-water-contamination-advisory-navigator.js) → `/learn/drinking-water-contamination-advisory-navigator` (auto-listed on `/learn`)
- **Feature directory:** [`src/features/drinkingWaterContaminationAdvisoryNavigator/`](../src/features/drinkingWaterContaminationAdvisoryNavigator/)
  - `schema.js` — constants, strict ISO date/timestamp validation, and record/draft validators
  - `privacy.js` — wraps `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; enforces exact HTTPS `ALLOWED_OFFICIAL_HOSTS`, strips non-canonical query params/fragments, redacts personal data and utility/sample/address IDs, and neutralizes CSV formula injection
  - `catalog.js` — `OFFICIAL_SOURCES`, `STATE_AUTHORITIES`, `PUBLIC_LAB_PATHWAYS`, `COMPLAINT_PROCEDURES`, `AUTHORITATIVE_UPDATE_STEPS`, `ADVISORY_GLOSSARY`, and clearly labelled `ILLUSTRATIVE_ADVISORIES`
  - `engine.js` — freshness evaluation, conflict detection (never picks a winner silently), missing-locality/withdrawn handling, jurisdiction-scoped authority routing, unsupported health/treatment detector, CSV export, and redacted report builder
  - `AdvisoryPanels.jsx` — accessible modular UI panels
  - `DrinkingWaterContaminationAdvisoryNavigator.jsx` — main page reusing `StandardPageHeader`, `LoadingState`, `EmptyState`, and `ErrorState`
  - `workspace.css` — mobile-first styles reusing `src/index.css` tokens, non-color-only badges, `:focus-visible`, 44px touch targets, `prefers-reduced-motion`, `forced-colors`, and `@media print`
- **Cross-linked companion tools:** `/learn/drinking-water-quality-navigator`, `/learn/drinking-water-quality-testing-contamination-navigator`, `/learn/drinking-water-lab-report-provenance`

## Source Ownership, Freshness & Update Process

- **Owner:** Civic Help Setu Maintainers (community-reviewed static reference).
- **Review cadence:** Re-verify every **90 to 180 days** directly against live official HTTPS government portals.
- **Freshness rules (`evaluateSourceFreshness`):**
  - `0–120 days`: `verified` (green accent + checkmark symbol)
  - `121–180 days`: `review_soon` (neutral + symbol)
  - `>180 days` or marked `stale`: `stale` (triggers non-blocking stale-data banner and warning badge; link remains accessible for direct re-verification)
  - `unavailable`, `conflicting`, `expired`, invalid/future date, or non-allowlisted URL: clickable link is withheld and official national fallback portals are shown instead
- **Maintainer update steps:**
  1. Open each official URL directly and verify issuing authority, geographic coverage, active status, and any published timestamp.
  2. Update `lastVerifiedDate` (`YYYY-MM-DD`) only after direct verification; leave `publishedDate` / `publishedAt` as `null` whenever no canonical publication date or timestamp exists.
  3. Never delete a withdrawn or superseded advisory silently — keep it visible with `revisionStatus: 'withdrawn'` (plus `withdrawnAt` and `withdrawalReason`) or `revisionStatus: 'superseded'` (plus `supersededById`).
  4. When two notices overlap and conflict for the same jurisdiction, mark both `conflicting` (and/or link via `conflictGroupId`) so the UI warns residents to confirm directly with the issuing authority.
  5. Keep `ALLOWED_OFFICIAL_HOSTS` exact and minimal — no wildcards or third-party blogs.
  6. Update `GUIDE_META.ruleVersion` and re-run automated tests, lint, security lint, and production build before opening a pull request.

## Edge-Case Handling

- **Conflicting advisories:** `detectAdvisoryConflicts()` groups both explicitly linked (`conflictGroupId`) and automatically detected overlapping incompatible categories for the same `jurisdictionKey` (excluding withdrawn/superseded records). Surfaces a `role="alert"` conflict banner and side-by-side records without picking a winner.
- **Missing locality data:** Records lacking `localityBoundary` or `hasCompleteLocality` are flagged `missing_locality` with explicit uncertainty warnings — never applied city-wide or treated as safe.
- **Withdrawn notices:** Retained by default in the advisory explorer (`includeWithdrawn = true`) with withdrawal timestamp, reason, and caution against recirculating outdated screenshots.
- **Stale, empty, loading, error, and unavailable-source states:** Dedicated reusable `LoadingState`, `EmptyState`, `ErrorState` (with bounded retry + national fallback links), non-blocking stale-data banner, offline notice, and unavailable-source link-withholding panel.

## Privacy & Safety Guarantees

- **Zero persistence or external submission:** All selections and discrepancy report drafts remain strictly inside React session memory — zero `localStorage`, zero `sessionStorage`, zero cookies, zero analytics, and zero network uploads.
- **Automatic redaction:** Redacts email, phone, Aadhaar, PAN, voter/passport IDs, grievance/app/utility/sample/consumer IDs, OTP/PIN/passwords, IFSC/UPI/account numbers, vehicle plates, GPS coordinates, and house/flat/door numbers before rendering preview text.
- **No unsupported health or treatment advice:** Catalog copy avoids DIY water-treatment recipes, dosing, boiling durations, filter guarantees, or medical diagnoses, and `checkUnsupportedHealthOrTreatmentAdvice()` flags prohibited phrasing in automated tests and user-drafted reports.

## Limitations

1. **No live advisory ingestion:** Illustrative advisory scenarios (`dataKind: 'illustrative_scenario'`) demonstrate verification, revision, conflict, withdrawal, missing-locality, stale, and unavailable-source states. They are **not** live public-health alerts.
2. **Partial state/city coverage:** Only helpline `1916` for DJB (Delhi) and BMC (Mumbai) is shown — and only after the user confirms they lie inside that utility's service boundary. Other states/UTs display honest fallback links without invented helplines, lab fees, or SLA timelines.
3. **UP Jal Nigam (Rural) stale marker:** `src-upjn-stale` intentionally retains `lastVerifiedDate: '2026-04-02'` so the >180-day stale-data warning is exercised until re-verified.
4. **Independent informational tool:** Cannot file official grievances, certify water safety, or replace local health officials.

## Automated Verification

```bash
npx vitest run src/features/drinkingWaterContaminationAdvisoryNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/drinkingWaterContaminationAdvisoryNavigator src/learn/routes/drinking-water-contamination-advisory-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/drinkingWaterContaminationAdvisoryNavigator src/learn/routes/drinking-water-contamination-advisory-navigator.js
npm run build
```
