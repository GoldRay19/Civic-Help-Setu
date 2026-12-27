# Pedestrian Crossing Signal Fault & Accessible Detour Reporting Hub (#6110)

An independent civic-information workspace under `/learn/pedestrian-crossing-signal-fault-hub` that helps residents inspect verified road-authority portals, separate national-to-municipal rules, verify accessible detour notices, and prepare privacy-safe signal-fault evidence without sharing personal credentials.

> **Important:** Civic Help Setu is not a government authority. It does not operate signals, submit official complaints directly, make legal decisions, or guarantee outcomes. User-entered notes and local drafts are never official case status.

## Route & Non-Duplication Boundary

The route is registered via the zero-conflict auto-discovered loader in `src/learn/routes/pedestrian-crossing-signal-fault-hub.js` (no edits to `App.jsx` or `Navbar.jsx`).

How this hub complements existing pages without duplicating them:
- **`/signal-outage-reports` (#2743):** Live API-backed traffic-signal outage & visibility report queue with staff triage and SLA escalation.
- **`/pedestrian-barrier-map` (#757):** Footpath, curb-ramp, and tactile paving barrier map with mobility-constrained route planning.
- **`/learn/bridge-inspection-closure-hub` (#6229):** Bridge inspection closure notices and bridge diversion tracking.
- **`/learn/pedestrian-crossing-signal-fault-hub` (#6110):** Verified road-authority source provenance, 5-level jurisdiction separation (`national`, `state`, `district`, `municipal`, `agency`), accessible detour approval/superseding tracking, stale/conflicting/unavailable/incomplete review flags, guided resident evidence preparation with draft recovery & duplicate detection, role-gated reviewer notes, and multilingual plain-language copy (`en`, `hi`, `mr`).

## Architecture

| File | Purpose |
| --- | --- |
| `src/learn/routes/pedestrian-crossing-signal-fault-hub.js` | Auto-discovered `/learn` route entry |
| `src/features/pedestrianCrossingSignalFaultHub/catalog.js` | Verified top-level portals, 5-layer jurisdiction rules, plain-language glossary, evidence checklist, and illustrative notices |
| `src/features/pedestrianCrossingSignalFaultHub/privacy.js` | Credential/PII redaction (`password`, `OTP`, `Aadhaar`, `PAN`, `bank/IFSC`, `UPI`, `email`, `phone`, `vehicle plate`), URL safety checks, and log redaction |
| `src/features/pedestrianCrossingSignalFaultHub/signalHubEngine.js` | Schema validation, freshness/expiry evaluation, conflict & review-flag detection, jurisdiction separation, duplicate detection, permissions, immutable audit trail, and printable summary builder |
| `src/features/pedestrianCrossingSignalFaultHub/storage.js` | PII-redacted `localStorage` draft recovery, saved drafts, reviewer notes, and audit trail persistence with SSR fallback |
| `src/features/pedestrianCrossingSignalFaultHub/translations.js` | Multilingual-ready plain-language UI copy (`en`, `hi`, `mr`) |
| `src/features/pedestrianCrossingSignalFaultHub/PedestrianCrossingSignalFaultHub.jsx` | Responsive, keyboard-accessible React hub with loading, empty, offline, retry, error, and low-bandwidth compact states |
| `src/features/pedestrianCrossingSignalFaultHub/workspace.css` | Accessible high-contrast, reduced-motion-safe, and `@media print` styles |

## Source Provenance & Freshness Policy

- Every record models `issuingAuthority`, `jurisdictionLevel`, `jurisdictionName`, `sourceUrl`, `publicationDate`, `effectiveDate`, `lastVerifiedAt`, `verificationStatus`, `sourceVersion`, and `amendmentHistory`.
- Sample records are marked `isIllustrativeSample: true` and contain **no** real personal data or credentials.
- Freshness thresholds (defaults in `catalog.js`):
  - **Current:** `<= 14` days since `lastVerifiedAt`
  - **Stale:** `15–45` days since `lastVerifiedAt`
  - **Expired:** `> 45` days since `lastVerifiedAt`
- Portal links reference only verified top-level `.gov.in` / `.nic.in` portals already used in Civic Help Setu:
  - `https://112.gov.in/` (ERSS Emergency)
  - `https://morth.nic.in/` (MoRTH)
  - `https://nhai.gov.in/` (NHAI)
  - `https://accessibleindia.gov.in/` (Accessible India Campaign)
  - `https://mohua.gov.in/` (MoHUA)
  - `https://pgportal.gov.in/` (CPGRAMS)
  - `https://rtionline.gov.in/` (RTI Online)
  - `https://grievances.maharashtra.gov.in/` (Maharashtra Aaple Sarkar Grievance Portal)
  - `https://pwd.delhi.gov.in/` (Delhi PWD)
  - `https://bbmp.gov.in/` (BBMP)
  - `https://smartcities.gov.in/` (Smart Cities Mission)

## Privacy & Permissions

- Forms never request passwords, OTPs, full identity numbers, bank credentials, or unnecessary personal documents.
- `redactSensitiveText()` runs on live warnings, local draft persistence, reviewer notes, printable summaries, and `redactForLog()`.
- Local role preview enforces `canPerformAction(role, action)`:
  - `resident`: view, create local drafts, check duplicates, print summary (cannot add public-record reviewer notes).
  - `reviewer`: adds redacted reviewer notes and flags.
  - `editor` / `admin`: higher-level catalog actions in the permission matrix.

## Verification

```bash
npx vitest run src/features/pedestrianCrossingSignalFaultHub src/learn/LearnRoutes.test.jsx
npx eslint src/features/pedestrianCrossingSignalFaultHub src/learn/routes/pedestrian-crossing-signal-fault-hub.js
npm run build
```
