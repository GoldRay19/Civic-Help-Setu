# Emergency Electricity & Water Outage Impact Reporting Hub (#8041)

## Overview
This feature adds a responsive, keyboard-accessible, low-bandwidth civic information tool at:

- `/learn/emergency-electricity-water-outage-impact-hub`

It connects residents to official electricity and water outage notices, verified complaint channels, emergency supply announcements, and restoration updates while strictly separating **confirmed estimates** from **unverified observations**.

> **Important:** All incident notices bundled with this repository are clearly labeled **illustrative sample records**. Civic Help Setu does not operate a live government outage feed, dispatch repair crews, or submit tickets on a resident's behalf. For immediate life-safety hazards, call **112**.

## Architecture & Reused Repository Patterns
Auto-registered by `src/learn/LearnRoutes.jsx` via `import.meta.glob('./routes/*.js')` with zero edits to shared routing or shell files:

| File | Responsibility |
| --- | --- |
| `src/learn/routes/emergency-electricity-water-outage-impact-hub.js` | Lazy route registration under `/learn/*` |
| `src/features/emergencyElectricityWaterOutageImpactHub/catalog.js` | Jurisdictions, localities, official source registry, feed availability entries, illustrative notices, and glossary. Reuses `EMERGENCY_SAFETY_GUIDANCE`, `UTILITY_CONTACTS_CATALOG`, `UPPCL_DISCOMS`, and `WATER_BOARD_AUTHORITIES`. |
| `src/features/emergencyElectricityWaterOutageImpactHub/privacy.js` | Plain-text sanitization, `safeHttpUrl` wrapper, PII blocking (Aadhaar, PAN, phone, email, UPI, consumer/meter ID, house/flat number, OTP/password/biometrics), sensitive health and household vulnerability blocking, and structured report validation. |
| `src/features/emergencyElectricityWaterOutageImpactHub/storage.js` | Consent-gated `localStorage` persistence (off by default, schema-versioned, redacted before write, instant erase on revoke, safe recovery from corrupt JSON). |
| `src/features/emergencyElectricityWaterOutageImpactHub/engine.js` | Notice freshness evaluation (>6h), source freshness (>90d), duplicate detection (reference code and 45-minute locality overlap), conflicting confirmed ETA detection, feed health assessment, filtering, and plain-text offline summary builder. |
| `src/features/emergencyElectricityWaterOutageImpactHub/HubPanels.jsx` | Accessible panels reusing `LoadingState`, `EmptyState`, and `ErrorState` from `src/components/common/AsyncStatePanel.jsx`. |
| `src/features/emergencyElectricityWaterOutageImpactHub/OutageImpactHub.jsx` | Container reusing `StandardPageHeader`, skip link, arrow-key/Home/End tablist, offline listener, low-bandwidth compact mode, and opt-in local storage toggle. |
| `src/features/emergencyElectricityWaterOutageImpactHub/workspace.css` | Scoped responsive styles aligned with Civic Help Setu CSS variables, `prefers-reduced-motion`, and `@media print`. |

## Source Ownership & Update Process
Authoritative contacts and URLs are reused from repository services rather than invented:

- **Delhi Electricity (`IN-DL`)**: Department of Power, GNCTD / BSES / TPDDL (`https://power.delhi.gov.in`, `https://www.bsesdelhi.com`) — owner: state energy department & licensed discoms.
- **Delhi Water (`IN-DL`)**: Delhi Jal Board (`https://delhijalboard.delhi.gov.in`, helpline `1916`).
- **Bengaluru Water (`IN-KA`)**: BWSSB (`https://bwssb.karnataka.gov.in`, helpline `1916`).
- **Pune Water (`IN-MH`)**: PMC Water Supply Department (`https://www.pmc.gov.in/en/water-supply`). Portal reference is verified; structured outage feed is flagged `unavailable`.
- **Uttar Pradesh Electricity (`IN-UP`)**: UPPCL (`https://uppcl.org`, helpline `1912`). Intentionally retains an older verification date (`2025-02-01`) to exercise stale-source (>90 days) warnings honestly.
- **National Emergency & Grievance**: NDMA (`https://ndma.gov.in`, `112` / `1077`) and CPGRAMS (`https://pgportal.gov.in`).

### Update & Re-Verification Workflow
1. Confirm the official HTTPS URL, jurisdiction, and helpline directly on the agency portal.
2. Update `lastVerifiedDate` and `lastVerifiedAt` in the underlying service (`utilityOutageAssistanceService.js` / `waterMeterDisputeService.js`) or `catalog.js`.
3. Update `feedStatus` / `DATA_FEEDS` honestly (`available`, `stale`, `unavailable`, or `missing_feed`). Never fabricate availability or restoration timelines.
4. Re-run targeted unit/UI tests and `npm run lint:security`.

## Data Quality Semantics
- **Confirmed vs unverified**: Official notices and informal observations render in separate sections with distinct labels and styling. Unverified rumour ETAs are never mixed into official ETA conflict counts.
- **Duplicate incidents**: Notices sharing a `referenceCode + utility + jurisdictionId`, or unreferenced records sharing `utility + jurisdictionId + locality + verificationStatus` within 45 minutes, are grouped rather than silently dropped.
- **Conflicting ETAs**: When two or more non-duplicate confirmed notices for the same utility and locality publish different ETAs, both values remain visible with an alert — no fake midpoint is calculated.
- **Missing / unavailable feeds**: Missing or unreachable feeds render explicit unavailable-source warnings and link back to the official portal.

## Privacy & Limitations
- Impact reports stay strictly local in memory (or consent-gated `localStorage`) and are never transmitted.
- Free-text and locality fields actively block direct PII as well as health conditions, medical device dependency, disability, pregnancy, infant, elderly-living-alone, income, caste, and religion details.
- **Limitations**: No live utility API polling, no server-side moderation queue, no SMS push alerts, no map layer (deliberately omitted for low-bandwidth devices), and partial geographic coverage (Delhi, Bengaluru, Pune, Uttar Pradesh, plus explicit unindexed fallback).
