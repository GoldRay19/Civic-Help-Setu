# Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (`#6915`)

## Overview
- **Issue**: `#6915` — `[NSOC26][level3][feature] Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard`
- **Route**: `/learn/urban-flooding-hotspot-reporting-drainage-accountability` (auto-discovered via [`src/learn/routes/urban-flooding-hotspot-reporting-drainage-accountability.js`](../src/learn/routes/urban-flooding-hotspot-reporting-drainage-accountability.js))
- **Feature Module**: [`src/features/urbanFloodingDrainageAccountability/`](../src/features/urbanFloodingDrainageAccountability/)
- **Schema Version**: `1.0.0` (with immutable forward migration from `0.9.0`)
- **Shared-File Footprint**: Zero edits to `src/App.jsx`, `Navbar.jsx`, `package.json`, `api/`, `firebase/`, or `src/locales/`.

## Scope & Non-Implication Notice
This tool is an **information and navigation aid only**. It does **not** submit, deliver, track, or approve government services, make legal or asset-ownership determinations, dispatch emergency response, or guarantee inspection/repair outcomes.

## Multi-Level Authority Coverage
| Level | Example Records | Transparent Edge Cases |
| --- | --- | --- |
| **Central** | NDMA, IMD, MoHUA / CPHEEO (2019), CPGRAMS, Central RTI Online, NHAI, Indian Railways, CPCB | `incomplete` (IMD live API disconnected), `conflicting` (NHAI / Railway RUB corridor handoffs) |
| **State** | Maharashtra UDD GR Index, Aaple Sarkar Grievance Portal, MPCB, TN Revenue, UP Rahat | `aging` (Aaple Sarkar approaching 90d window), `incomplete` (MPCB effluent-only; TN utility split), `missing_date` (UP Rahat) |
| **District** | DDMA / NDMI directory, DDMA Delhi, Live Pumping Telemetry placeholder | `incomplete` (per-district NIC URLs vary), `unavailable` (`sourceUrl: null`, no unified public API) |
| **Local Body (ULB)** | BMC (Mumbai), PMC (Pune), MCD (Delhi), GCC (Chennai), BBMP (Bengaluru) | `conflicting` (Delhi MCD/PWD/DDA/DJB split), `incomplete` (Chennai stormwater vs sewer split), `outdated` (BBMP > 90d window) |

Every source record displays at point of use: **authority**, **HTTPS `.gov.in`/`.nic.in` source URL** (or explicit `Unavailable`), **last-verified date**, **geography**, **rule version**, and a computed **freshness badge**.

## Data Flow

```mermaid
flowchart LR
  Catalog["catalog.js (Official Sources, Jurisdictions, Illustrative Samples)"] --> Engine["engine.js (Freshness, Routing, Filters, KPIs)"]
  Answers["Guided Decision Points"] --> Engine
  Draft["Local Draft & Private Note"] --> Privacy["privacy.js (PII Scan, Redaction, Allowlist Projection)"]
  Privacy --> Packet["Local Redacted Packet (Private Notes Excluded)"]
  Packet --> Storage["storage.js (User-Scoped localStorage Only)"]
  Correction["Correction Form"] --> Privacy
  Privacy --> Queue["Local Correction Queue (mutatesOfficialCatalog: false)"]
  Queue --> Storage
```

### Data Layer Separation
1. `official` — versioned `.gov.in`/`.nic.in` references (or `sourceUrl: null` when unavailable) in `catalog.js`.
2. `derived` — computed freshness badges, routing outputs, KPIs, and clearly labeled illustrative sample rows (`isOfficialRecord: false`, `isOfficialFinding: false`).
3. `resident_local` — allowlist-projected, redacted browser drafts (`isPubliclyPublished: false`, `isSubmittedToAuthority: false`).
4. `private_note` — collapsed reminder field strictly excluded from previews and exports.
5. `community_correction` — locally queued discrepancy reports (`status: local_queued_not_sent`, `mutatesOfficialCatalog: false`).

## Source Maintenance Process
### Freshness Tiers (`FRESHNESS_TIERS` in `schema.js`)
| Tier | Max Window | Examples |
| --- | --- | --- |
| `operational_feed` | `7` days | IMD advisory portal, live telemetry placeholder |
| `grievance_portal` | `90` days | Central/state/district/ULB grievance portals |
| `notice_circular` | `120` days | State GR indexes, corridor handover notes |
| `statutory_framework` | `180` days | NDMA guidelines, CPHEEO manual, RTI portal, CPCB |

Sources at `>= 75%` of their window display `Aging`; sources past `100%` automatically downgrade to `Outdated`. Edge states (`unavailable`, `missing_date`, `conflicting`, `incomplete`) always take precedence over `fresh`.

### Updating a Source Entry
1. Confirm HTTPS reachability, `.gov.in`/`.nic.in` host, authority name, active circular/version, and geography on the official portal.
2. Update `OFFICIAL_SOURCES` in `catalog.js`: bump `ruleVersion`, append to `versionHistory` (keep prior entries), update `lastVerifiedDate` (`YYYY-MM-DD`), and record `supersededBy` when replacing a rule.
3. For unverified/unavailable entries, set `status: 'unavailable'` with `sourceUrl: null` and `availabilityNote` — never fabricate links, SLAs, or phone numbers.
4. Run `schemaAndPrivacy.test.js` to validate every record via `validateSourceRecord()`.

## Correction Reporting Workflow
In **Sources & Corrections** (or via **Flag / report correction** on any source card):
1. `validateCorrectionReport()` checks target source ID, discrepancy type, description length (15–800 chars), and strictly HTTPS `.gov.in`/`.nic.in` replacement URLs.
2. `sanitizeCorrectionForQueue()` redacts sensitive data and blocks credentials/critical-infrastructure tokens before queueing locally.
3. Queued items **never** mutate `OFFICIAL_SOURCES` or leave the browser. Maintainers apply verified corrections through reviewed pull requests.

## Privacy & Security Controls
- **Data minimization**: Ward/zone labels, public landmarks, dates, and coarse depth bands only.
- **PII & secret scanning (`privacy.js`)**: Redacts Aadhaar-like IDs, PAN, bank/card/IFSC, UPI handles, emails, Indian phones, vehicle plates, high-precision GPS (`3+` decimals), house/flat numbers, and prefixed names; blocks export for passwords/OTPs/API keys and critical-infrastructure terms (`SCADA`, `PLC`, `RTU`, override codes, restricted blueprints, CCTV feeds).
- **Attachment screening**: Local metadata check only; blocks executables, scripts, SVG, HTML, archives, and double extensions; warns that EXIF GPS, faces, and vehicle plates are **not** automatically stripped.
- **Formula-safe CSV**: Prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'`.
- **Scoped storage**: `civic-help-setu:ufda:v1:<scope>` with safe recovery for unavailable, blocked, corrupt, or quota-exceeded storage plus a one-click clear button.

## Verification Commands
```bash
npx vitest run src/features/urbanFloodingDrainageAccountability src/learn/LearnRoutes.test.jsx
npx eslint src/features/urbanFloodingDrainageAccountability src/learn/routes/urban-flooding-hotspot-reporting-drainage-accountability.js
npm run lint:security
npm run build
```
