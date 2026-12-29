# Public Transport Accessibility Audit and Barrier Resolution Portal

Issues: `#6857` (baseline catalog entry), `#6877` (comprehensive jurisdiction-aware workflow)
Route: `/learn/public-transport-accessibility-audit`

## Objective & Scope Boundary

This module provides a guided, jurisdiction-aware civic workflow for **Public Transport Accessibility Audit and Barrier Resolution Portal** across India.

Civic Help Setu is an **information and navigation aid only**. It is not a government service, legal determination, accessibility certification, emergency dispatch system, or guarantee of eligibility, repair, or outcome.

> **Emergency safety note:** For immediate life-safety hazards (blocked emergency exits, live electrical hazards, collapsed ramps, severe injury, or stranded passengers requiring urgent assistance), call **112** or the transit operator's official helpline directly.

## Module Architecture

| File | Responsibility |
| --- | --- |
| `src/features/publicTransportAccessibilityAudit/catalog.js` | Central/state/UT/district/local-body authority matrix, transport modes, local body types, barrier categories, process stages, status explanations, checklists, verified official source metadata, conflict/gap register, storage disclosure, and reporting guide. |
| `src/features/publicTransportAccessibilityAudit/privacy.js` | HTTPS-only URL sanitizer, sensitive pattern detection/redaction (Aadhaar, PAN, passport, IFSC, bank account, email, phone, UDID/disability cert IDs, PNR/ticket/pass IDs, vehicle registrations, staff badge IDs, OTP/password/PIN, DOB, labeled names), public-safe field allowlist, and storage policy flags. |
| `src/features/publicTransportAccessibilityAudit/engine.js` | Deterministic source freshness evaluator, jurisdiction/mode/local-body router (including central vs. state branching and Kolkata Metro exception), source filter, form validator, redacted TXT/JSON packet builders, and public-safe incorrect-information report draft builder. |
| `src/features/publicTransportAccessibilityAudit/PublicTransportAccessibilityAudit.jsx` | Accessible, responsive 5-tab workflow supporting standalone and embedded modes, roving-tabindex keyboard navigation, ARIA live announcements, validation, loading, empty, offline, and error states. |
| `src/features/publicTransportAccessibilityAudit/Workspace.jsx` | Thin route wrapper. |
| `src/features/publicTransportAccessibilityAudit/workspace.css` | Scoped high-contrast responsive stylesheet with `:focus-visible`, reduced-motion, and print rules. |
| `src/learn/routes/public-transport-accessibility-audit.js` | Auto-discovered `/learn/public-transport-accessibility-audit` route registration. |
| `src/data/international-support/issue-6857-public-transport-accessibility-audit.js` | Backward-compatible `#6857` journey bridge embedding `<Workspace embedded />` and reusing the authoritative catalog and PII redactor. |

## Jurisdiction & Authority Matrix

Rules are never applied universally across jurisdictions or transit modes:

| Level | Authorities Covered | Accessibility Scope |
| --- | --- | --- |
| **Local / Field** | Depot Manager, Station Master, Municipal/Ward Engineering Office, Cantonment Board, Gram Panchayat | Frontline acknowledgement, manual assistance, temporary hazard cordoning, local registers, shelter/kerb/footpath repairs. |
| **District** | District Collector / DM, RTO / RTA, District PwD Welfare Officer | Multi-agency ownership coordination (operator vs. ULB vs. PWD), ISBT/district depot corridors, route/permit oversight. |
| **State / UT** | STUs (DTC, MSRTC, BMTC, MTC, UPSRTC, RSRTC, WBTC), JV Metro SPVs (DMRC, BMRCL, CMRL), State Commissioner for PwDs | State circulars, bus procurement/retrofitting, JV metro station interiors, statutory state-level disability-rights escalation. |
| **National** | DEPwD, MoRTH, MoHUA, Indian Railways (RailMadad), DGCA / AirSewa, CCPD, CPGRAMS | RPwD Act 2016 Sec. 40/41/44, Rule 15 & G.S.R. 413(E) (Harmonised Guidelines 2021), AIS-052/AIS-153, Railway 2023 Guidelines, aviation CAR, Kolkata Metro (Indian Railways zone), and central statutory escalation. |

Covered individual state/UT profiles: **NCT of Delhi, Maharashtra, Karnataka, Tamil Nadu, Uttar Pradesh, Rajasthan, and West Bengal** — plus an explicit **`other_state` fallback profile** that refuses to generalize another state's bus undertaking or SCPD portal.

## Data Flow & Privacy Safeguards

- **In-memory only**: All decision selections, checklist ticks, notes, privacy scratchpad text, and report drafts live strictly inside React component memory (`useState`).
- **Zero server transmission**: No user input, checklist status, or draft packet is sent to any backend API, analytics service, or third-party host.
- **No browser persistence**: No `localStorage`, `sessionStorage`, cookies, or tracking beacons are created.
- **Public view isolation**: This module has no public submission feed. `stripToPublicSummary()` applies an explicit allowlist of non-PII categorical keys (`stateId`, `modeId`, `localBodyType`, `barrierCategory`, `stageId`, `sourceId`, `reportedStatus`, `issueCategory`).
- **Automatic redaction**: `redactSensitiveText()` strips Aadhaar, PAN, passport, IFSC, bank account, email, phone, UDID/disability certificate IDs, PNR/ticket/pass numbers, vehicle registration plates, driver/conductor badge IDs, OTP/password/PIN, DOB, and labeled personal names from TXT/JSON packets, the `#6857` bridge summary, and incorrect-information report drafts.
- **URL safety**: `sanitizeOfficialUrl()` accepts only valid `https://` URLs with no embedded credentials. Missing or invalid URLs render as unavailable with in-person / RTI guidance.
- **Resetting data**: Clicking **Reset session data** or reloading/closing the tab wipes every value immediately.

## Source Maintenance & Freshness Indicators

Every source displays its issuing authority, applicable geography, rule/notice version, `lastVerified` date, freshness badge, and clickable HTTPS link (or unavailable fallback) directly at the point of use.

Supported evaluated freshness statuses:
- `active` — Verified official HTTPS URL within its review window.
- `due_soon` — At or above 80% of the configured `maxAgeDays` window.
- `stale` — Exceeds `maxAgeDays` (or flagged pending retrofit-circular confirmation).
- `outdated` — Superseded edition (for example, the 2016 MoUD Harmonised Guidelines replaced by 2021 via G.S.R. 413(E)).
- `conflicting` — Conflicting central/state/local guidance applies; manual check required.
- `unverified` — Missing/future `lastVerified` date or direct filing page requires manual confirmation.
- `unavailable` — No uniform public HTTPS URL exists (for example, ward-level bus-shelter audit registers).

Recommended maintenance cadence:
- Active grievance portals (`RailMadad`, `AirSewa`): every **120 days**
- Statutory acts, guidelines, state portals, and transport corporations: every **180 days** (or immediately upon Gazette amendment)
- Local availability notes: every **90 days**

When updating a source entry in `catalog.js`, verify the live HTTPS destination, confirm the rule/Gazette version, update `lastVerified` (`YYYY-MM-DD`), adjust `explicitStatus`/`statusNote`, and re-run the test suite.

## How Users Report Incorrect, Outdated, or Conflicting Information

1. Open the **Report Outdated Info** tab inside the portal.
2. Select the affected source record (or choose *No matching source*) and issue category (`broken_url`, `outdated_rule`, `wrong_authority`, `conflicting_guidance`, or `missing_local_source`).
3. Enter a brief non-sensitive description and an optional replacement `https://` URL. Non-HTTPS URLs are automatically rejected and sensitive patterns are auto-redacted.
4. Generate, review, and copy/download the public-safe JSON draft (`publicViewSafe: true`).
5. Submit the draft via a repository issue or pull request so maintainers can verify the official portal/gazette and update `catalog.js`.

## Automated Testing

- `src/features/publicTransportAccessibilityAudit/engineAndPrivacy.test.js` — Jurisdiction routing variations (including fallback state and Kolkata Metro exception), source freshness edge cases, conflict filtering, form validation, privacy redaction/allowlist, URL sanitization, and packet/report builders.
- `src/features/publicTransportAccessibilityAudit/PublicTransportAccessibilityAudit.test.jsx` — Interactive jsdom UI tests covering tab keyboard navigation, jurisdiction switching, checklist progress, validation/privacy alerts, packet generation, clipboard/error handling, source filter empty state, offline banner, loading state, and session reset.
- `src/features/publicTransportAccessibilityAudit/PublicTransportAccessibilityAudit.ssr.test.jsx` — Server-side rendering test in standalone and embedded modes plus route registry verification.
- `src/data/international-support/issue-6857-public-transport-accessibility-audit.test.jsx` — Backward-compatible `#6857` bridge metadata and redaction tests.
