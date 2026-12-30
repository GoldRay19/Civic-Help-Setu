# Public Transport Disruption and Passenger Rights Information Hub (`#7484`)

## Overview
- **Issue**: `#7484` — `[NSOC26][level3][feature] Public transport disruption and passenger rights information hub`
- **Route**: `/learn/public-transport-disruption-passenger-rights-hub` (auto-discovered via [`src/learn/routes/public-transport-disruption-passenger-rights-hub.js`](../src/learn/routes/public-transport-disruption-passenger-rights-hub.js) — zero edits to `src/App.jsx`)
- **Feature Directory**: [`src/features/publicTransportDisruptionHub/`](../src/features/publicTransportDisruptionHub/)
- **Schema Version**: `1.0.0`
- **Catalog Rule Version**: `2026.12-r1`

## Relationship to Existing Repository Features
Existing transport routes remain untouched so this PR stays strictly scoped:
- `/learn/transit-disruption-game` (`src/pages/TransitDisruptionGamePage.jsx`): Untimed simulation game.
- `/learn/bus-route-diversion-alternate-stop` (`src/features/5549-bus-route-diversion-alternate-stop/`): Diversion notice & alternate stop worksheet.
- `/learn/railway-passenger-refund-status` (`src/features/railway-passenger-refund-status/`): Rail refund troubleshooting checklist.
- `/learn/transit-accessibility-interchange-planner` (`src/features/transitInterchangePlanner/`): Accessible station interchange planner.

This hub adds a unified **source-backed disruption & passenger rights workflow** with:
1. Jurisdiction- and mode-aware routing across 6 authority tiers (`central`, `state`, `municipal_operator`, `metro_spv`, `consumer_forum`, `accessibility_oversight`).
2. Five-stage explainable workflow separating official notice verification, minimised evidence preservation, operator grievance, statutory escalation, and RTI/consumer facilitation.
3. Side-by-side separation of **official-format illustrative advisories** (`illustrative_demo`) and **user-submitted unverified reports** (`user_submitted_unverified` / `unverified`), with independent `disruptionStartDate`, `announcedRestorationDate`, `revisedRestorationDate`, `actualResumptionDate`, and `refundClaimWindowEndDate`.
4. Deterministic conflict detection (`contradictory_resumption`, `route_diversion_mismatch`, `refund_eligibility_dispute`, `accessibility_gap_unreported`, `missing_official_advisory`) plus a validated review state machine and SHA-256 hash-chained audit history reusing `canonicalStringify`, `GENESIS_AUDIT_HASH`, and `sha256Hex` from [`src/services/privacyIntegrityService.js`](../src/services/privacyIntegrityService.js).
5. Privacy-minimised local logging, automatic PII redaction, masked reference validation, and CWE-1236 formula-safe CSV/JSON exports.

## Emergency Public Transport Continuity Notices (`#8061`)

- The `Emergency Notices` tab provides operator and district/service-area filters for curated official notices covering temporary route or stop changes, suspensions, pickup points, and accessible travel advisories. Each notice must match a listed operator source and include publication and last-verified timestamps.
- Separate operators remain separate even when service areas overlap. Overlaps are called out for confirmation with each operator. A revised notice supersedes its predecessor; withdrawn and superseded notices leave the active view and remain in expandable history. Notices last checked more than 24 hours ago, or with unknown/future check times, are withheld from active route details.
- The repository has no live operator feed and no verified emergency notice to publish at this update. The active feed starts empty and links residents to dated official operator sources. Curators may add a notice only after checking the official source, jurisdiction, route wording, accessibility details, and any withdrawal or revision state. A checked source landing page does not confirm live service.
- Maintainers add curated rows to `CURATED_EMERGENCY_NOTICES` in `src/features/publicTransportDisruptionHub/emergencyNoticeEngine.js` after reviewing the operator notice. Keep its official source ID matched to the operating authority, preserve publication and last-verified timestamps, and add a new row with `supersedesId` when an official route notice is revised.
- Crowd-sourced reports remain unverified in the separate passenger-report workflow and can never appear as approved evacuation routes. No live vehicle positions are inferred. On connectivity loss, the existing offline banner says official pages cannot be checked live; missing operator sources are shown as unavailable rather than guessed.

## Configuration Reference

| Configuration | File | Default Value | Purpose |
| --- | --- | --- | --- |
| `STORAGE_KEY` | `storage.js` | `chs.public_transport_disruption_hub.v1` | Versioned browser `localStorage` key (falls back to in-memory when unavailable). |
| `DEFAULT_REFERENCE_DATE` | `schema.js` | `2026-12-29` | Reference ISO date for deterministic freshness and overdue calculations. |
| `FRESHNESS_POLICIES.service_helpline` | `schema.js` | review `21d` / stale `30d` | Review and staleness thresholds for operator helpline/grievance portals. |
| `FRESHNESS_POLICIES.operator_charter_sop` | `schema.js` | review `45d` / stale `60d` | Review and staleness thresholds for citizen charters and diversion SOPs. |
| `FRESHNESS_POLICIES.consumer_redressal_portal` | `schema.js` | review `60d` / stale `90d` | Review and staleness thresholds for consumer & RTI portals. |
| `FRESHNESS_POLICIES.national_accessibility_policy` | `schema.js` | review `120d` / stale `180d` | Review and staleness thresholds for central accessibility guidelines. |
| `ALLOWED_OFFICIAL_HOSTS` | `privacy.js` | 22 verified hosts | HTTPS-only outbound official URL allowlist (blocks HTTP, IPs, localhost, credentials, shorteners). |
| `FORBIDDEN_SENSITIVE_KEYS` | `schema.js` | 21 sensitive field keys | Blocks sensitive personal identifiers in structured validation. |
| `MAX_LOCAL_REPORTS` | `schema.js` | `50` | Maximum locally stored unverified passenger reports. |
| `MAX_AUDIT_ENTRIES` | `schema.js` | `100` | Maximum retained hash-chained audit entries. |

### Component Props (`PublicTransportDisruptionHub`)
- `initialTab`: `'pathway' | 'records' | 'conflicts' | 'log' | 'sources'` (default `'pathway'`)
- `initialLanguage`: `'en' | 'hi'` (default `'en'`)
- `initialLoadState`: `'ready' | 'loading' | 'error'` (default `'ready'`)
- `simulateOffline`: `boolean` (default `false`) — surfaces offline/cached-guidance banner
- `simulateLoadError`: `boolean` (default `false`) — surfaces recoverable `ErrorState` with retry
- `referenceDate`: ISO `YYYY-MM-DD` string (default `DEFAULT_REFERENCE_DATE`)

## Data Provenance & Non-Determination Guarantee
- Every external link uses an HTTPS URL verified in this repository and displays `(leaves Civic Help Setu)`.
- `publicationDate` is explicitly `null` (rendered as `Not stated on landing page`) wherever a cited portal landing page does not confirm a publication date. Confirmed dates: DePwD Universal Accessibility Guidelines 2021 (`2023-06-05`) and RPwD Rules 2017 Standards (`2024-03-08`).
- Uncatalogued regional metro SPV disruption portals are explicitly marked `missing` rather than inventing links.
- Central RTI Online (`rtionline.gov.in`) is explicitly marked `unsupported` for state RTCs and municipal bus corporations.
- Sample advisories carry `dataOrigin: 'illustrative_demo'` and `verificationStatus: 'illustrative_only'`. User-entered reports are locked to `dataOrigin: 'user_submitted_unverified'` and `verificationStatus: 'unverified'`.
- Civic Help Setu never claims to make official determinations, calculate binding refunds, or submit government applications.

## Automated Tests
- `engine.test.js`: Freshness classification, jurisdiction/mode authority routing across all tiers plus missing/unsupported uncertainty, independent timeline evaluation, rights scoping, conflict detection, validated state transitions, SHA-256 hash-chain integrity & tamper detection, formula-safe CSV/JSON exports.
- `privacyAndSchema.test.js`: Official HTTPS URL allowlist, PII redaction (email, Aadhaar-like, PAN, IFSC, mobile, long digits, GPS, labeled names), masked ref validation, CWE-1236 formula neutralization, schema rejections, `localStorage` corruption recovery & unverified enforcement.
- `PublicTransportDisruptionHub.test.jsx`: Disclaimer banner, EN/HI toggle, ARIA keyboard tab navigation, side-by-side separation + empty filter states, local report logging with masked-ref blocking & PII redaction, conflict review appending hash-chained audit entry, loading/offline/error/retry states, source dates & clear-local-data.
- `PublicTransportDisruptionHub.ssr.test.jsx`: SSR rendering via `renderToStaticMarkup` without browser globals, single `<h1>`, and non-determination notice.

## Manual Verification Notes
1. Open `/learn/public-transport-disruption-passenger-rights-hub` in desktop (`>= 1140px`) and mobile (`~375px`) viewports; confirm zero horizontal overflow.
2. Verify the amber non-determination disclaimer banner is visible above the tabs.
3. On **1. Routing & Rights**, switch between `Maharashtra` / `city_bus`, `Delhi` / `metro_rail`, `Karnataka` / `metro_rail` (verify `missing_metro_portal` uncertainty flag), and `long_distance_rail` (verify `RailMadad` + `Central RTI`).
4. On **2. Advisories vs Reports**, confirm `Official-Format / Demo Advisories` (`illustrative_demo`) and `User-Submitted / Unverified Reports` (`user_submitted_unverified`) appear in separate columns with independent date fields. Enter `zzznomatch999` in search to confirm both `EmptyState` views render.
5. On **3. Conflicts & Audit**, select a conflict, pick an allowed transition, enter a reason containing a fake email/phone, submit, and confirm the audit chain stays `intact` with redacted markers.
6. On **4. Log Report & Export**, test submitting a raw 12-digit reference (must be blocked), then submit a masked reference (`WB-12-XX44`) and confirm it persists across reload as `unverified`. Test both CSV and JSON export buttons.
7. On **5. Sources & Checklist**, confirm every row shows `Publication Date`, `Last Verified`, `Freshness`, `Coverage`, `Scope Limit`, and `(leaves Civic Help Setu)` for outbound links.
8. Test keyboard navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End` on tabs), EN/HI toggle, **Print summary view**, and **Clear All Local Data**.
