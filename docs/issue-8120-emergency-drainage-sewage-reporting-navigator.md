# Emergency Public Drainage Overflow & Sewage Exposure Reporting Navigator (`#8120`)

## Overview
- **Issue**: `#8120` — `[NSOC26][level3][feature] Emergency public drainage overflow and sewage exposure reporting navigator`
- **Route**: `/learn/emergency-drainage-sewage-reporting-navigator` (auto-discovered via [`src/learn/routes/emergency-drainage-sewage-reporting-navigator.js`](../src/learn/routes/emergency-drainage-sewage-reporting-navigator.js))
- **Feature Module**: [`src/features/emergencyDrainageSewageNavigator/`](../src/features/emergencyDrainageSewageNavigator/)
- **Schema Version**: `1.0.0`
- **Ruleset Version**: `2026.12.30-r1` (`lastReviewedDate`: `2026-12-30`)
- **Shared-File Footprint**: Zero edits to `src/App.jsx`, `src/components/Navbar.jsx`, `package.json`, `api/`, `firebase/`, or `src/locales/`. Integrates into site navigation automatically via `LearnRoutes.jsx` and reuses `StandardPageHeader`, `AsyncStatePanel`, `dataMinimization.js`, `locationPermission.js`, `imageMetadataStripper.js`, and theme CSS tokens from `src/index.css`.

## What This Workflow Does (and Does Not Do)
1. **Urgency Triage**: Separates immediate life-safety emergencies (open/missing manhole, fallen live wire near water, collapsing slab/road edge, toxic fumes), urgent sanitation/exposure hazards (raw sewage in pedestrian areas, drinking-water/school/clinic proximity), rain/flood surge escalation, and routine maintenance.
2. **Cross-Agency Routing**: Routes 6 issue categories across municipal stormwater/public works (SWD), water & sewerage boards, municipal sanitation/public health, SPCB/PCC, district disaster management (DDMA), drinking-water quality wings, highway/railway culvert operators (NHAI/Railways), and private/campus operators — with explicit handoff notes for overlapping boundaries.
3. **Location Privacy Controls**: Defaults to manual coarse public location (state/UT, city/district, ward/zone, public landmark). Optional browser geolocation runs strictly on explicit user action via `src/utils/locationPermission.js`, immediately rounds coordinates (`2dp` ~1.1 km or `3dp` ~110 m, or omitted), exposes a clear-location button, and excludes rounded coordinates from drafts/exports unless opted in.
4. **Incomplete Location Handling**: Classifies location readiness (`complete_coarse`, `partial_draft`, `incomplete_needs_location`). Never blocks saving an urgent observation as a local incomplete draft, while clearly flagging missing city/ward/landmark fields before official dispatch.
5. **Duplicate & Recurrence Detection**: Compares category relatedness, state/district/ward matches, landmark token overlap, rounded-coordinate proximity, and observation date window (`<= 14 days`) to surface likely/possible duplicates. Lets the user explicitly link a follow-up event onto the existing report's chronology or keep a separate draft.
6. **Evidence Guidance & Unsafe-Cleanup Prevention**: Lists safe, distance-based observation steps and explicit **Never do** rules referencing the Prohibition of Employment as Manual Scavengers and their Rehabilitation Act, 2013 (`indiacode.nic.in`) and CDC floodwater precautions (`cdc.gov`). Never instructs DIY sewer entry, cover lifting, wading, or chemical unblocking. Optional local photo checking reuses `src/utils/imageMetadataStripper.js` without uploading bytes.
7. **Status History & Privacy-Gated Exports**: Maintains an append-only local `statusHistory` timeline (`officiallySubmitted: false`, `officiallyVerified: false`), privacy-gated preview, clipboard copy, `.txt`, CWE-1236 formula-safe `.csv`, and forbidden-key-stripped `.json` exports.
8. **Accessible, Plain-Language, Low-Bandwidth UI**: Single `<h1>`, skip link, roving-`tabIndex` keyboard tabs (`ArrowRight`, `ArrowLeft`, `Home`, `End`), `aria-live="polite"` announcements, `role="alert"` safety/validation messages, plain-language toggle + glossary, low-bandwidth compact layout toggle, dark/light theme tokens, responsive overflow-safe CSS, and print styles.

### Explicit Non-Claims
- **Not a government portal or emergency dispatch system.** Civic Help Setu never submits complaints or monitors live tickets, rainfall warnings, or pumping telemetry.
- **No invented contacts, fees, availability, or SLAs.** Only verified official portals/helplines are listed; unlisted districts fall back honestly to `OTHER` / `Swachhata-MoHUA (1969 / sbmurban.org)`.
- **Appearance alone cannot confirm untreated sewage or chemical toxicity.**
- **Local storage notes never mutate official catalogs or imply official verification.**

## Non-Duplication With Companion Routes
Existing drainage and sanitation routes are cross-linked inside the **Routing & Escalation** tab:
- `/learn/sewer-overflow-reporting` — Delhi/Mumbai city-specific source-review workflow.
- `/learn/drainage-outfall-pollution-navigator` (`#6446`) — polluted waterbody outfalls, Schedule VI benchmarks, and SPCB escalation.
- `/learn/urban-flooding-hotspot-drainage-dashboard` (`#6895`) — urban flooding hotspot accountability.
- `/learn/urban-flooding-waterlogging-multi-agency-grievance-guide` — multi-agency waterlogging grievance prep.
- `/learn/drainage-catchment-desilting-explorer` — pre-monsoon catchment desilting accountability.
- `/learn/municipal-drainage-outfall-directory` (`#5629`) — public drainage asset/maintenance responsibility directory.
- `/sewer-septic-service-guide` — sewer connection and septic desludging guide.

## Source Ownership & Update Process
- **Owner**: `Civic Help Setu Sanitation & Drainage Content Maintainers`
- **Canonical Catalog**: [`src/features/emergencyDrainageSewageNavigator/sources.js`](../src/features/emergencyDrainageSewageNavigator/sources.js)
- **Freshness Windows (`FRESHNESS_TIERS` in `schema.js`)**:
  | Tier | Max Window | Examples |
  | --- | --- | --- |
  | `operational_feed` | `7` days | IMD live nowcasts (`incomplete`), unified municipal ticket API (`unavailable`) |
  | `emergency_channel` | `30` days | ERSS 112, DJB, BMC, BWSSB, CMWSSB, HMWSSB, KWA |
  | `grievance_portal` | `90` days | Swachhata-MoHUA / SBM-Urban, CPGRAMS, NHAI (`conflicting`/stale), RailMadad (`expired`) |
  | `technical_manual` | `120` days | MoHUA CPHEEO manuals, CDC floodwater safety precautions |
  | `statutory_framework` | `180` days | NDMA framework, CPCB, India Code (2013 Act), RTI Online, NGT |

### How to Update a Source
1. Confirm HTTPS reachability, official domain ownership, jurisdiction scope, active helpline wording, and publication date directly on the official portal.
2. Add any new official hostname explicitly to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying it is an authoritative government or public-health domain.
3. Update `OFFICIAL_SOURCES` / `STATE_PROFILES` in `sources.js` and bump `ruleVersion` and `lastReviewedDate` in `CATALOG_METADATA`.
4. Never fabricate URLs, phone numbers, fees, or resolution timelines. If a feed or local portal cannot be verified, set `status: 'unavailable'` (`sourceUrl: null`) or `status: 'missing'` (`lastVerifiedDate: null`).
5. Submit changes through a reviewed Git pull request and run the verification commands below.

## Privacy, Redaction & Safety Safeguards
- Storage key: `chs.emergency_drainage_sewage_navigator.v1` in `localStorage` with SSR/private-mode in-memory fallback and corrupt-payload recovery.
- Text redaction builds on `minimizeForExternal()` (`src/utils/dataMinimization.js`) plus domain-specific checks for UPI handles, bank/IFSC strings, labeled private names, house/flat numbers, 4+ decimal GPS pairs, and generic OTP/PIN/password strings.
- `validateMaskedReference()` blocks PII and unmasked 9+ digit tracking references.
- `safeOfficialHttpsUrl()` requires HTTPS, rejects credentials/localhost/IP literals/URL shorteners, and restricts links to `ALLOWED_OFFICIAL_HOSTS`.
- `checkAttachmentNameSafety()` blocks SVG/HTML/executable/double-extension files before delegating to `stripImageMetadata()` (`src/utils/imageMetadataStripper.js`). Visual faces, children, and plates inside image pixels are **not** automatically blurred.
- `escapeCsvCell()` neutralizes formula injection (CWE-1236) and `stripForbiddenKeys()` cleans JSON exports.
- Synthetic sample records (`SYNTHETIC_SAMPLE_REPORTS`) contain zero real personal data and display `Illustrative Sample — Synthetic`.

## Known Limitations
- State-specific water/sewerage portals are preloaded for Delhi, Mumbai (MH), Bengaluru (KA), Chennai (TN), Hyderabad (TG), Kerala, UP, Gujarat, and West Bengal, with `OTHER` falling back to Swachhata-MoHUA (1969), CPGRAMS, and CPCB. Individual district/town ULB portals are intentionally not guessed.
- No live IMD weather warnings, live ticket-status APIs, pumping telemetry, or automatic complaint submission are connected.
- Client-side duplicate detection operates strictly on the user's local browser reports (and loaded synthetic samples), not across other residents' private submissions.
- Automated text redaction reduces accidental PII exposure but cannot catch every possible name or address phrasing.
- Photo metadata inspection runs locally only and cannot blur faces, text, or license plates visible in the image itself.

## Verification Commands
```bash
npx vitest run src/features/emergencyDrainageSewageNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyDrainageSewageNavigator src/learn/routes/emergency-drainage-sewage-reporting-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyDrainageSewageNavigator src/learn/routes/emergency-drainage-sewage-reporting-navigator.js
npm run build
```
