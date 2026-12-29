# Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (#6875)

## Overview

An independent, responsive, WCAG-accessible civic workflow at `/learn/urban-flooding-hotspot-drainage-accountability` that helps residents:

1. Identify the competent public authority across **central, state/UT, district, local-body, and institutional (highway/rail/utility)** tiers without applying one jurisdiction's rules universally.
2. Inspect **issuing authority, HTTPS official URL, last-verified date, applicable geography, rule/notice version, and freshness/data-gap status** at the point of use.
3. Prepare safe, privacy-minimized drainage records and checklists with explicit separation between **resident preparation steps** and **official authority stages**.
4. Review an **Accountability Dashboard** containing strictly synthetic illustrative examples (`isIllustrativeSample: true`) demonstrating freshness, missing-source, and multi-agency handoff states.
5. Prepare zero-PII local drafts for reporting incorrect, outdated, conflicting, or missing official information.

> **Scope notice:** This module is an information and navigation aid only. It is **not** a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.

## Non-Duplication & Zero-Conflict Layout

Before implementing `#6875`, existing flooding/drainage assets were audited and cross-linked instead of modified:

- `/stormwater-accountability` (source review & maintainer queue)
- `/learn/drainage-catchment-desilting-explorer`
- `/learn/municipal-drainage-outfall-directory`
- `/learn/municipal-drain-cleaning-schedule-missed-service-complaint`
- `/municipal-stormwater-reporting`
- `/municipal-desilting-schedule`
- `/flood-depth-reports`
- `/learn/wetland-waterbody-encroachment-reporting`

This feature uses the auto-discovered Learn route layout documented in `src/learn/LearnRoutes.jsx`, adding only:

- `src/learn/routes/urban-flooding-hotspot-drainage-accountability.js`
- `src/features/urbanFloodingHotspotAccountability/`
- `docs/issue-6875-urban-flooding-hotspot-drainage-accountability.md`

No shared files (`src/App.jsx`, `src/components/Navbar.jsx`, `package.json`, etc.) are modified.

## Data Flow

```mermaid
flowchart LR
  User["Resident (Browser)"] --> Routing["Guided Routing & Freshness Engine"]
  Catalog["catalog.js (Verified Sources + Synthetic Samples)"] --> Routing
  Catalog --> Dashboard["Public Accountability Dashboard (isPublicView: true)"]
  User --> DraftForm["Private Draft / Error-Report Form"]
  DraftForm --> Privacy["privacy.js + schema.js (PII Redaction, <=3dp Coords, Masked Ref)"]
  Privacy --> LocalStore["storage.js (localStorage / memory fallback, isPublicView: false)"]
  LocalStore --> Export["Redacted .txt / .json / .csv Export (CWE-1236 Safe)"]
```

- **Zero backend transmission:** Neither hotspot drafts nor source-correction drafts are uploaded to any server.
- **Public-vs-private isolation:** `getPublicDashboardRecords()` strictly filters `isPublicView === true && isIllustrativeSample === true`. User drafts carry `isPublicView: false`, `officiallyConfirmed: false`, and `submittedToGovernment: false`, and never appear in the public dashboard.
- **Storage recovery:** Corrupt/version-mismatched payloads reset safely; blocked/full `localStorage` falls back to temporary in-memory mode. One-click **Clear all local data** deletes stored drafts and checklist ticks.

## Privacy & Security Safeguards

- **URL allowlist:** Only canonical HTTPS hosts in `ALLOWED_OFFICIAL_HOSTS` render as links; HTTP, `javascript:`, credentialed URLs, and spoofed subdomains are withheld and marked `missing`.
- **Automatic PII redaction:** Scans and replaces email, UPI handles, Aadhaar-like 12-digit numbers, PAN, IFSC, phone numbers, long numeric account/card sequences, OTP/PIN/password literals, vehicle plates, 4+ decimal exact GPS coordinates, exact flat/house/door numbers, and labeled personal names.
- **Coordinate minimization:** Optional approximate coordinates are bounded to India and capped at **3 decimal places (~110 m)**.
- **Reference masking:** Portal/work-order references are trimmed to a short suffix (`XXXX-4821`).
- **Spreadsheet safety:** CSV exports neutralize formula prefixes (`=`, `+`, `-`, `@`, tab, CR) per CWE-1236.
- **Metadata reminder:** Users are explicitly warned to strip EXIF/GPS metadata and crop faces, plates, or doorways before attaching photos on external government portals.

## Source Freshness Policy & Maintenance

Relative to review date (`DEFAULT_REFERENCE_DATE = '2026-12-29'`):

| Freshness Tier | Verified | Aging | Stale | Expired |
| --- | --- | --- | --- | --- |
| `rainfall_advisory` | ≤ 1d | ≤ 3d | ≤ 7d | > 7d |
| `work_order_status` | ≤ 7d | ≤ 14d | ≤ 30d | > 30d |
| `desilting_schedule` | ≤ 30d | ≤ 60d | ≤ 120d | > 120d |
| `municipal_grievance` | ≤ 90d | ≤ 180d | ≤ 365d | > 365d |
| `statutory_guideline` | ≤ 180d | ≤ 270d | ≤ 365d | > 365d |

Special states:
- `conflicting`: overlapping/disputed jurisdiction (e.g., Delhi MCD / PWD / DDA / I&FC) or future verification date.
- `missing`: unverified or withheld URL (e.g., West Bengal municipal portal left unlinked instead of guessed) or invalid date.
- `unavailable`: live external feed not integrated (e.g., live IMD rainfall alerts).

To maintain sources:
1. Confirm the official HTTPS portal directly and ensure its host appears in `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.
2. Verify issuing authority, applicable geography, rule/notice version, and fees/deadlines on the live site.
3. Update `url`, `ruleOrNoticeVersion`, `lastVerifiedDate` (`YYYY-MM-DD`), and `catalogStatus` in `catalog.js`.
4. Run the verification commands below before opening a PR.

## How Users Report Incorrect Information

1. Open the **Sources & Report Error** tab in the workflow.
2. Select the affected `sourceId` and issue type (`outdated_link_or_date`, `wrong_jurisdiction_or_owner`, `missing_official_source`, `conflicting_rule_or_notice`, `broken_or_unavailable_portal`, or `privacy_or_safety_concern`).
3. Optionally include an official HTTPS replacement URL and a short description containing **no personal data**.
4. Save the zero-PII local correction draft (`COR-...`, `submittedToServer: false`) and copy its details into a GitHub issue in the `Civic-Help-Setu` repository for maintainer review.

## Known Limitations

- No live IMD rainfall bulletin or municipal work-order API integration.
- District-specific portals across India and many state municipal portals are not preloaded; they remain explicitly marked `missing`.
- Official statutory/portal descriptions remain in published English when UI chrome switches to Hindi (`hi`), with explicit disclosure.

## Verification Commands

```bash
npx vitest run src/features/urbanFloodingHotspotAccountability src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanFloodingHotspotAccountability src/learn/routes/urban-flooding-hotspot-drainage-accountability.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/urbanFloodingHotspotAccountability src/learn/routes/urban-flooding-hotspot-drainage-accountability.js
npm run build
```
