# Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (`#6895`)

## Overview
- **Issue**: `#6895` — `[NSOC26][level3][feature] Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard`
- **Route**: `/learn/urban-flooding-hotspot-drainage-dashboard` (auto-discovered via [`src/learn/routes/urban-flooding-hotspot-drainage-dashboard.js`](../src/learn/routes/urban-flooding-hotspot-drainage-dashboard.js))
- **Feature Module**: [`src/features/urbanFloodingHotspotDashboard/`](../src/features/urbanFloodingHotspotDashboard/)
- **Schema Version**: `1.0.0` (with immutable forward migration from `0.9.0`)
- **Shared-File Footprint**: Zero edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `package.json`, `api/`, `firebase/`, or `src/locales/`.

## Scope & Non-Implication Notice
This workspace is an **information and navigation aid only**. It is **not**:
- a government service or official grievance portal;
- a legal determination of land, road, culvert, or drain ownership;
- an emergency dispatch system (an immediate safety banner appears when danger is selected);
- a guarantee of eligibility, inspection, repair timeline, or outcome.

## Jurisdiction Coverage & Edge States
| Authority Level | Records Included | Edge Conditions Represented |
| --- | --- | --- |
| **Central** | NDMA, IMD, MoHUA / CPHEEO (2019), CPGRAMS, Central RTI Online, NHAI / RailMadad corridor interface | `incomplete` (IMD live feed not streamed, 7-day operational window), `conflicting` (highway/railway culvert handoff) |
| **State** | Maharashtra UDD GR Index, Maharashtra WRD, Maharashtra Aaple Sarkar Grievance Portal, MPCB Water Quality | `incomplete` (MPCB covers pollution/effluent only; non-Maharashtra state boards not preloaded), `aging` proximity tracking |
| **District** | DDMA generic multi-ward layer, District/Ward live pumping telemetry feed | `incomplete` (district-specific NIC URLs vary and are not preloaded), `unavailable` (`sourceUrl: null`, no live API) |
| **Local Body (ULB)** | BMC / MCGM (Mumbai), MCD / DDA (Delhi), GCC (Chennai), BBMP (Bengaluru Urban) | `conflicting` (Delhi multi-agency road/drain split), `incomplete` (Chennai sewer vs stormwater utility split), `outdated` (BBMP verification dated `2026-03-12` > 120-day window) |

Every official source record displays at point of use: **issuing authority**, **HTTPS `.gov.in`/`.nic.in` source URL** (or explicit `Unavailable`), **last-verified date**, **applicable geography**, **rule or notice version**, and a computed **freshness badge** (`fresh`, `aging`, `outdated`, `missing_date`, `incomplete`, `conflicting`, `unavailable`).

## Data Flow

```mermaid
flowchart LR
  Catalog["catalog.js (Official Sources, Jurisdictions, Illustrative Samples)"] --> Engine["engine.js (Freshness, Routing, Filters, Derived KPIs)"]
  Wizard["Guided Workflow Answers"] --> Engine
  Draft["Local Draft Form & Private Note"] --> Privacy["privacy.js (PII Scan, Redaction, Allowlist Projection)"]
  Privacy --> Preview["Local Redacted Preview (No Private Notes / No Upload)"]
  Engine --> Export["Privacy-Gated Export (Copy / .txt / Print)"]
  Preview --> Export
  Draft --> Storage["storage.js (User-Scoped localStorage Only)"]
  Checklist["Preparation Checklist"] --> Storage
  Correction["Correction Report Form"] --> Privacy
  Privacy --> Queue["Local Correction Queue (Never Mutates Catalog)"]
  Queue --> Storage
```

### Data Layer Separation
1. **`official`**: Versioned reference records in `catalog.js` with verified HTTPS `.gov.in`/`.nic.in` URLs (or `sourceUrl: null` when unavailable), published/last-verified dates, rule/notice versions, and version history.
2. **`derived`**: Freshness states, routing results, KPI totals, and illustrative sample hotspot rows (`isOfficialRecord: false`, `isOfficialFinding: false`).
3. **`resident_local`**: Browser-only hotspot drafts projected through `buildPublicHotspotProjection()` — allowlist-only, PII-redacted, `isPubliclyPublished: false`.
4. **`private_note`**: Optional local reminder text kept strictly inside a collapsed private disclosure and **excluded** from redacted previews and exports.
5. **`community_correction`**: Locally queued discrepancy reports sanitized via `sanitizeCorrectionForQueue()` (`mutatesOfficialCatalog: false`).

No network requests transmit user drafts, checklists, file metadata, or correction reports.

## Source Maintenance Process
### Freshness Windows (`FRESHNESS_TIERS` in `schema.js`)
| Tier | Max Window | Applies To |
| --- | --- | --- |
| `operational_feed` | `7` days | Live weather advisories (IMD), pumping/desilting telemetry |
| `grievance_portal` | `90` days | Central, state, district, and ULB grievance portals |
| `notice_circular` | `120` days | State GR indexes, handover notes, corridor advisories |
| `statutory_framework` | `180` days | National policy frameworks, CPHEEO manuals, RTI portals |

Entries passing 75% of their tier window show `Aging (re-verify soon)`. Entries past 100% automatically downgrade to `Outdated` with the computed day count.

### Updating a Source Record
1. Verify reachability, HTTPS certificate, `.gov.in`/`.nic.in` host, issuing authority, active notice/circular version, and applicable geography directly on the official portal.
2. Update `OFFICIAL_SOURCES` in [`catalog.js`](../src/features/urbanFloodingHotspotDashboard/catalog.js): bump `ruleOrNoticeVersion`, append an entry to `versionHistory` (do not erase prior revisions), set `lastVerifiedDate` (`YYYY-MM-DD`), and populate `supersededBy` if an older rule was replaced.
3. If a portal or feed cannot be confirmed, set `status` to `'unavailable'` (with `sourceUrl: null` and `availabilityNote`), `'incomplete'` (listing `missingFields`), or `'conflicting'` (explaining `conflictingNotes`). Do **not** fabricate URLs, SLAs, or control-room phone numbers.
4. Run the test suite — `schemaAndPrivacy.test.js` validates every record against `validateSourceRecord()`.
5. If evolving the record shape beyond `1.0.0`, update `migrateRecordToCurrentVersion()` in `schema.js` and add migration tests.

## Correction Reporting Workflow
Residents can flag outdated rules, broken official URLs, conflicting jurisdictions, missing information, or possible sensitive-data exposure in the **Sources & Corrections** tab (or click **Flag / report correction** on any source card):
1. Input is validated by `validateCorrectionReport()` (requires target record ID, discrepancy type, 15–800 char description, and strictly HTTPS `.gov.in`/`.nic.in` if a replacement URL is suggested).
2. `sanitizeCorrectionForQueue()` redacts detected personal, financial, credential, GPS, or critical-infrastructure details before writing to the user-scoped local queue (`local_queued_not_sent`).
3. Queued items **never** mutate `OFFICIAL_SOURCES` directly and are **never** sent to any external server. Maintainers update the repository catalog only through reviewed pull requests after checking the cited official source.
4. For public GitHub correction reporting, submit an issue using the repository's **Incorrect Information** template citing the source ID (e.g., `SRC-ULB-BBMP-16`) and the official `.gov.in`/`.nic.in` URL — without posting personal details.

## Privacy & Security Safeguards
- **Input minimization**: Forms ask only for general ward/zone labels, public landmarks, dates, and coarse depth bands.
- **Sensitive-data detection & redaction (`privacy.js`)**: Scans and redacts passwords/OTPs/API keys, Aadhaar-like numbers, PAN, bank/card/IFSC, UPI handles, emails, Indian phone numbers, vehicle plates, exact GPS coordinates (`3+` decimals), critical-infrastructure terms (`SCADA`, `PLC/RTU`, override codes, restricted blueprints, CCTV feeds), house/flat numbers, and prefixed person names.
- **Public-preview isolation**: `buildPublicHotspotProjection()` copies only allowlisted redacted fields, excludes `privateNotes`, blocks previews containing credentials or critical-infrastructure details, and always sets `isPubliclyPublished: false`.
- **Privacy-gated export**: Copy, `.txt` download, and print are disabled until the user checks the non-submission/privacy acknowledgment **and** blocking PII is absent from the generated summary. Exports always carry `NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY`.
- **Formula-safe CSV**: `buildSafeSourceAuditCsv()` prefixes leading `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
- **Attachment metadata check**: Inspects filename/MIME/size locally only (never uploads bytes), blocks script/executable/SVG and double extensions (e.g., `photo.jpg.exe`), and warns that EXIF GPS tags, PDF metadata, faces, and vehicle plates are **not** automatically stripped.
- **Scoped persistence**: `localStorage` keys are namespaced as `civic-help-setu:ufhd:v1:<scope>` with safe recovery for blocked, corrupt, or quota-exceeded storage.

## Accessibility & States
- Single `<h1>`, skip link, semantic landmarks (`<header>`, `<nav>`, `<main>`, `<fieldset>`/`<legend>`, `<table>` with `<caption>` and `<th scope="col">`).
- Full keyboard tablist (`ArrowRight`, `ArrowLeft`, `Home`, `End`, roving `tabIndex`, focus transfer).
- Visible `:focus-visible` outlines, color-independent status badges (icon + text), `aria-live="polite"` status announcements, `role="alert"` for safety/validation/offline/PII blockers, dark & light theme tokens, responsive mobile layout, low-bandwidth mode, `prefers-reduced-motion`, and `@media print` rules.
- Implemented and tested UI states: **validation**, **loading**, **empty**, **offline** (real `navigator.onLine` + preview toggle), and **error** (with retry and storage fallback).

## Known Limitations
- Live IMD alerts, municipal ticket statuses, and pumping/desilting feeds are not integrated.
- City-level portal records are illustrative starting coverage (BMC, MCD, GCC, BBMP, Maharashtra WRD/MPCB/Aaple Sarkar, central corridor/RTI/CPGRAMS); other states and districts fall back transparently to generic incomplete records until verified and added.
- Browser-side metadata checking cannot strip EXIF tags, faces, or printed personal data inside photos or PDFs.
- Local correction reports remain on-device until a maintainer updates the catalog via PR.

## Verification Commands
```bash
npx vitest run src/features/urbanFloodingHotspotDashboard src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanFloodingHotspotDashboard src/learn/routes/urban-flooding-hotspot-drainage-dashboard.js
npm run lint:security
npm run build
```
