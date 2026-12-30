# Emergency Public Alert Authenticity & Misinformation Verification Centre (`#8031`)

## Overview
This public-facing verification centre helps residents check whether a circulating emergency notice matches official alert records — while keeping issuing authority, source URL, timezone-qualified issue time, jurisdiction, expiry/revision history, duplicates, and conflicting authority statements transparent.

## Route & Integration
- **Route:** `/learn/emergency-alert-authenticity-verification`
- **Auto-discovered route file:** [`src/learn/routes/emergency-alert-authenticity-verification.js`](../src/learn/routes/emergency-alert-authenticity-verification.js) (loaded automatically by `src/learn/LearnRoutes.jsx`).
- **Navigation link:** Added to `EXPLORE_LINKS` in [`src/components/Navbar.jsx`](../src/components/Navbar.jsx) (`Emergency Alert Verification Centre`).
- **Page metadata:** Added to `ROUTE_METADATA` in [`src/components/RouteMetadata.jsx`](../src/components/RouteMetadata.jsx).
- **Reusable UI components:** Uses `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`).
- **Feature directory:** [`src/features/emergencyAlertAuthenticityVerification/`](../src/features/emergencyAlertAuthenticityVerification/)
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` for redaction, URL stripping, URL extraction, defanging, and FNV-1a fingerprinting.
  - `schema.js` — Domain enums, timezone-strict ISO-8601 parser (`Z` or `±HH:MM` required), forged/lookalike URL analyzer, form validators, and dataset integrity validator (including supersession cycle detection).
  - `catalog.js` — Verified Government of India portal references (`dataKind: 'official_reference'`), clearly labeled illustrative demo alerts and sample reports (`dataKind: 'illustrative_demo'`), and sample verification presets.
  - `verificationEngine.js` — Pure matching, lifecycle classification, duplicate detection, conflicting-authority detection, suspicious-report creation with automatic redaction, and low-bandwidth plain-text brief builder.
  - `storage.js` — Browser `localStorage` persistence (`chs_emergency_alert_authenticity_v1`) with mandatory pre-save redaction, corruption recovery, and in-memory fallback.
  - `Panels.jsx` — Alert Board, Correction & Withdrawal History, Report Suspicious Message, and Official Sources panels.
  - `EmergencyAlertAuthenticityCentre.jsx` — Main tabbed keyboard-accessible page with loading, empty, stale-data, error, retry, unavailable-source, and print/download brief workflows.
  - `workspace.css` — Scoped `.eaa-*` low-bandwidth styles reusing theme variables, `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, mobile stacking, and `@media print`.

## Core Safety & Verification Rules
1. **Never authenticate a screenshot alone:** Selecting the screenshot-only channel or checkbox always returns `cannot_authenticate_screenshot` with `authenticated: false`, even if the pasted text matches an official record.
2. **Forged and suspicious link detection:** Embedded and submitted URLs are checked without being opened or turned into clickable links (`defangedUrl`). The verifier flags dangerous schemes (`javascript:`, `data:`, `vbscript:`), hidden control characters, `@` userinfo spoofing, IP-literal hosts, punycode/non-ASCII IDN homographs, URL shorteners, lookalike `.gov.in.`/`gov-in` domains, suspicious TLDs, insecure `http://` on official hosts, and authority-to-host mismatches.
3. **Timezone-strict expiry and revision checks:** Timestamps without an explicit `Z` or `±HH:MM` offset are rejected as ambiguous and blocked from auto-expiry. Past expiry timestamps without an explicit official `sourceCondition` are held as `unverified` (`autoExpiryBlocked: true`).
4. **Duplicate detection:** Mirrored alerts (excluding legitimate `supersedesId`/`supersededById` revision pairs) and repeat suspicious reports are grouped by normalized text, token Jaccard overlap, and bigram Dice similarity. Existing reports are retained with incremented duplicate counts rather than silently deleted.
5. **Conflicting authority statements:** Active notices sharing a jurisdiction and hazard type with differing severity or recommended actions are flagged side-by-side (`tierRecencyTension` / `equalTierConflict`) instead of silently suppressing one source.
6. **No match is not proof of safety:** Absence from the local snapshot clearly reports uncertainty and directs users to open official portals directly.

## Official Sources, Ownership & Last-Verified Dates
| Source | Owner | Jurisdiction | Official URL | Last Verified | Availability |
| --- | --- | --- | --- | --- | --- |
| SACHET — NDMA CAP Portal | NDMA, Government of India | India (National & State feeds) | `https://sachet.ndma.gov.in/` | 2026-12-30 | available |
| National Disaster Management Authority (NDMA) | NDMA, Ministry of Home Affairs | India (National) | `https://ndma.gov.in/` | 2026-12-30 | available |
| MHA Disaster Management Division (NDM India) | Ministry of Home Affairs | India (National) | `https://ndmindia.mha.gov.in/` | 2026-12-30 | available |
| India Meteorological Department (IMD) | Ministry of Earth Sciences | India (National & Regional) | `https://mausam.imd.gov.in/` | 2026-12-30 | available |
| Central Water Commission (CWC) | Dept. of Water Resources | India (River basins) | `https://cwc.gov.in/` | 2026-12-30 | available |
| INCOIS | Ministry of Earth Sciences | India (Coastal & Marine) | `https://incois.gov.in/` | 2026-12-30 | available |
| Odisha SDMA (OSDMA) | Government of Odisha | Odisha (`IN-OD`) | `https://www.osdma.org/emergency-contacts/` | 2026-12-27 | available |
| Assam SDMA (ASDMA) | Government of Assam | Assam (`IN-AS`) | `https://asdma.assam.gov.in/` | 2026-12-27 | available |
| Kerala SDMA (KSDMA) | Government of Kerala | Kerala (`IN-KL`) | `https://sdma.kerala.gov.in/` | 2026-12-10 | unavailable |

## Update Process
1. Maintainers open the linked official authority portal directly (never via forwarded links) to confirm issuing authority, domain ownership, publication time with explicit timezone offset, affected jurisdiction, expiry clause, withdrawal notice, or superseding revision ID.
2. Update `OFFICIAL_SOURCES` and alert entries in [`catalog.js`](../src/features/emergencyAlertAuthenticityVerification/catalog.js), including `lastVerifiedDate` and `revisions[]`, via pull request.
3. Preserve superseded and withdrawn notices in the history array rather than deleting them so older forwarded messages remain checkable.
4. Run the verification commands below before merging.

## Privacy & Limitations
- **No live backend or government feed polling:** The centre runs entirely client-side and does not automatically fetch live alerts, publish citizen reports, or transmit data to government agencies.
- **Data minimization:** Suspicious-message submissions stay in browser `localStorage` under `chs_emergency_alert_authenticity_v1` (`NOT_PUBLISHED_LOCAL_ONLY`) with in-memory fallback. Emails, phone numbers, Aadhaar/PAN, OTP/PIN codes, coordinates, and reference IDs are redacted before storage or export.
- **No invented contacts, availability, or timelines:** Only verified portal URLs appear; no phone numbers, response-time promises, or unverified availability claims are fabricated.
- **Illustrative data boundary:** Entries tagged `dataKind: 'illustrative_demo'` demonstrate verification rules (forged links, expired warnings, revisions, withdrawals, conflicts, stale/unavailable sources) and must not be treated as live public warnings.
- **Local heuristic scope:** Similarity and URL checks are deterministic client-side heuristics, not cryptographic message-signature verification or official authenticity certification.

## Verification Commands
```bash
npx vitest run src/features/emergencyAlertAuthenticityVerification src/learn/LearnRoutes.test.jsx src/components/Navbar.test.jsx src/components/RouteMetadata.test.js
npx eslint src/features/emergencyAlertAuthenticityVerification src/learn/routes/emergency-alert-authenticity-verification.js src/components/Navbar.jsx src/components/RouteMetadata.jsx
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyAlertAuthenticityVerification src/learn/routes/emergency-alert-authenticity-verification.js
npm run build
```
