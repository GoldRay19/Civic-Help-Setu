# Emergency Railway Station Accessibility Assistance & Passenger Welfare Guide (`#8126`)

Route: `/learn/emergency-railway-station-assistance-guide`  
Registry file: [`src/learn/routes/emergency-railway-station-assistance-guide.js`](../src/learn/routes/emergency-railway-station-assistance-guide.js)  
Feature directory: [`src/features/emergencyRailwayStationAssistanceGuide/`](../src/features/emergencyRailwayStationAssistanceGuide/)

## Architecture & Minimal-Change Integration

Following the repository convention in [`src/learn/LearnRoutes.jsx`](../src/learn/LearnRoutes.jsx), this feature registers itself via a single auto-discovered route module in `src/learn/routes/` so it appears automatically in `/learn` without modifying shared files (`src/App.jsx`, `src/components/Navbar.jsx`, or existing railway modules).

It reuses existing Civic Help Setu design-system and safety utilities:
- `src/components/common/StandardPageHeader.jsx` (heading hierarchy, badge, breadcrumbs: `Home → Learn → Emergency Railway Station Assistance`)
- `src/components/common/AsyncStatePanel.jsx` (`LoadingState`, `EmptyState`, `ErrorState` with retry)
- `src/utils/dataMinimization.js` (`redactPersonalData`, `redactSecrets`, `stripUrlForSharing`)
- `src/utils/safeContent.js` (`safeHttpUrl`, `safeTelHref`, `sanitizePlainText`)
- `src/utils/printHtml.js` (`fillTextPrintWindow`, `PETITION_PRINT_BODY_STYLE`)
- Theme tokens from `src/index.css` (dark and `[data-theme="light"]` compatible)

## Module Overview

- `schema.js` — Strict ISO date validation, public HTTPS URL check (rejects HTTP, credentials, localhost, private IPs, `.local`), source/station validators (explicitly prohibiting live availability/staffing claims), and gap-report input validation.
- `privacy.js` — Redaction and detection for PNR, ticket/UTS numbers, UDID/disability certificate IDs, medical diagnoses, UPI/IFSC/bank details, OTP/PIN/IRCTC credentials, complaint refs, labeled names, Aadhaar/PAN, phone, and email; strips disallowed upload/PII keys; formula-safe CSV cell escaping.
- `catalog.js` — Verified national Indian Railways & welfare sources (`139` / RailMadad, NTES, Indian Railways, IRCTC Tourism, IRCTC Refund Rules, `112` ERSS, `1098` Child Helpline, `14567` Elderline, CPGRAMS, CCPD, DEPwD, India Code), 6 Zonal Railway portals (`NR`, `CR`, `WR`, `SR`, `ER`, `SCR`), 6 major station entries (`NDLS`, `CSMT`, `MMCT`, `MAS`, `HWH`, `SC`) without invented local desk contacts or live status claims, and 5 explicitly tagged `illustrative_edge_case` QA fixtures covering outdated contacts (`EX-OUT`), missing accessibility details (`EX-MIS`), unavailable source (`EX-UAV`), missing verification date (`EX-NDT`), and out-of-scope metro jurisdiction (`EX-MTR`).
- `engine.js` — Pure freshness, outdated-contact, missing-accessibility, jurisdiction-scope, search/filter, disruption action plan, redacted emergency-card text, safe CSV export, and redacted gap-report draft logic.
- `storage.js` — Consent-gated local-only `localStorage` persistence (`chs_emergency_rail_station_guide_v1`) with pre-save redaction, consent withdrawal/clear, and in-memory fallback.
- `translations.js` — Plain-language English (`en`) and Hindi (`hi`) UI copy and glossary.
- `GuidePanels.jsx` & `EmergencyRailwayStationAssistanceGuide.jsx` — Accessible, responsive 7-tab workspace with keyboard-navigable ARIA tabs (`ArrowLeft`, `ArrowRight`, `Home`, `End`), `aria-live` announcements, loading/empty/stale-data/error/unavailable-source states, offline banner, low-bandwidth compact mode, and print support.
- `workspace.css` — Mobile-first `.ersa-*` styles with 44px minimum touch targets, `:focus-visible` outlines, non-color-only badges, `prefers-reduced-motion`, and `@media print`.

## Source Ownership & Update Process

| Source group | Authoritative owner | Review role in repo | Review cadence |
| --- | --- | --- | --- |
| RailMadad, Helpline `139`, Indian Railways circulars | Ministry of Railways (Railway Board) | Civic Help Setu Transport Maintainer | Every 90 days (stale at >180 days) |
| NTES & Passenger Reservation Enquiry | CRIS (Ministry of Railways) | Civic Help Setu Transport Maintainer | Every 90 days |
| Zonal Railway portals (`NR`, `CR`, `WR`, `SR`, `ER`, `SCR`) | Concerned Zonal Railway HQ | Civic Help Setu Transport Maintainer | Every 90 days |
| e-Wheelchair & Refund Rules | IRCTC Ltd. | Civic Help Setu Accessibility Maintainer | Every 90 days |
| ERSS `112` / Childline `1098` / Elderline `14567` | MHA / MWCD / DoSJE | Civic Help Setu Welfare & Emergency Maintainer | Every 90 days |
| CPGRAMS / CCPD / DEPwD / India Code | DARPG / Office of CCPD / DEPwD / MoLJ | Civic Help Setu Escalation Maintainer | Every 90 days |

### How to update station or source records
1. Verify the updated URL, published notice, or station accessibility detail directly on the official `.gov.in` / Indian Railways authority publication (HTTPS only).
2. Update `lastVerifiedDate`, `publishedDate` (if stated), `sourceStatus`, `contactStatus`, and any newly verified `accessibilityDetails.<field>` entry (with `sourceId` or `sourceUrl`) in `catalog.js`.
3. Never publish unverified local phone numbers, platform booth guesses, or live availability statements. If a previously recorded contact is outdated, mark `contactStatus: 'outdated'` / `sourceStatus: 'stale'` and remove the unverified number; if a source cannot be reached, mark `sourceStatus: 'unavailable'`.
4. Contributors can use the in-app **Report data gap** tab to generate a privacy-redacted draft issue description locally.
5. Re-run tests, lint, security lint, and production build before opening a PR.

## Limitations & Safeguards

- **Independent informational tool:** Civic Help Setu is not affiliated with Indian Railways, CRIS, IRCTC, MHA, MWCD, DoSJE, DARPG, or CCPD. Nothing entered on the page is transmitted to any server.
- **No live staff or facility availability:** This guide never claims that a help desk is staffed, a lift/ramp is working, a wheelchair is in stock, or a waiting room is open.
- **Station-level accessibility gaps shown honestly:** Where physical station-level help-point locations are not backed by an audited official source in this repo, they are explicitly marked `unverified` or `missing` rather than invented.
- **Jurisdiction separation:** Urban metro and state rail systems are outside Indian Railways scope (`139` / RailMadad do not govern them); emergency life-safety calls still route to `112`.
- **Zero private passenger data:** Sensitive fields (PNR, ticket IDs, UDID/disability certificate numbers, diagnoses, phone numbers, emails, Aadhaar/PAN, UPI/IFSC/bank, OTP/PIN/passwords, complaint refs, labeled names) are warned against, stripped from saved state, and redacted in previews/exports.
- **QA fixtures are clearly labelled:** Records `EX-OUT`, `EX-MIS`, `EX-UAV`, `EX-NDT`, and `EX-MTR` carry `dataKind: 'illustrative_edge_case'` and visible `QA Edge-Case Fixture` badges so they are never mistaken for live station advisories.

## Verification

```bash
npx vitest run src/features/emergencyRailwayStationAssistanceGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyRailwayStationAssistanceGuide src/learn/routes/emergency-railway-station-assistance-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyRailwayStationAssistanceGuide src/learn/routes/emergency-railway-station-assistance-guide.js
npm run build
```
