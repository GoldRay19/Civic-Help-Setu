# Railway Disruption & Stranded Passenger Support Navigator (`#8037`)

## Route & Architecture
- **Auto-discovered route:** `/learn/railway-disruption-passenger-support-navigator`
  - Registry file: [`src/learn/routes/railway-disruption-passenger-support-navigator.js`](../src/learn/routes/railway-disruption-passenger-support-navigator.js) (loaded automatically by `src/learn/LearnRoutes.jsx` without editing shared files).
- **Feature directory:** [`src/features/railwayDisruptionSupport/`](../src/features/railwayDisruptionSupport/)
  - `catalog.js` — Verified HTTPS official sources, national/emergency helplines (`139`, `112`), accessibility and refund/TDR/complaint channels, offline reference cards, plain-language glossary, and clearly labeled illustrative station scenarios (cancelled services, duplicate notices, stale data, unavailable station contacts, unavailable source).
  - `engine.js` — Pure functions for ISO date parsing, source and record freshness evaluation (`>7d` operational / `>180d` statutory SLA, stale/unavailable source propagation), canonical duplicate-notice detection and grouping, station/district filtering, unavailable station contact fallback resolution, offline plain-text bundle generation, source catalog validation, and local note validation.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds PNR, TDR/RailMadad/UTS/PRS/refund ID, UPI handle, and OTP masking plus HTTPS-only official URL sanitization (blocks non-HTTPS, localhost, and private IPs).
  - `i18n.js` — English (`en`) verified baseline with Hindi (`hi`) and Marathi (`mr`) starter parity and automatic fallback to English.
  - `storage.js` — Offline-first `localStorage` persistence with mandatory pre-save PII redaction and safe in-memory fallback.
  - `RailwayDisruptionSupportNavigator.jsx` — Responsive, keyboard-accessible (`role="tablist"`, Arrow/Home/End keys, skip link, `:focus-visible`), low-bandwidth navigator reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), covering loading, empty, stale-data, error, and unavailable-source states.
  - `navigator.css` — Scoped `.rdsn-*` styling supporting light/dark CSS variables, reduced motion, low-bandwidth mode, mobile layout, and `@media print`.

## Source Ownership & Official Links
| Source | Owner | Jurisdiction | URL | Last Verified | SLA |
| --- | --- | --- | --- | --- | --- |
| NTES — National Train Enquiry System | CRIS / Ministry of Railways | National (Indian Railways) | `https://enquiry.indianrail.gov.in/` | 2026-12-30 | 7d |
| RailMadad & Helpline 139 | Ministry of Railways — Indian Railways | National (Indian Railways) | `https://railmadad.indianrailways.gov.in/` | 2026-12-30 | 180d |
| Indian Railways Official Portal | Ministry of Railways | National (Indian Railways) | `https://indianrailways.gov.in/` | 2026-12-30 | 180d |
| IRCTC E-Ticket Cancellation & Refund | IRCTC | National (IRCTC e-tickets) | `https://www.irctc.co.in/` | 2026-12-30 | 180d |
| IRCTC Counter Ticket Operations | IRCTC / Indian Railways | National (PRS counter tickets) | `https://www.operations.irctc.co.in/` | 2026-12-28 | 180d |
| Divyangjan Assistance Portal | Ministry of Railways | National (Indian Railways) | `https://divyangjanid.indianrail.gov.in/` | 2026-12-28 | 180d |
| CPGRAMS Public Grievance Portal | DARPG, Government of India | National (Central Ministries) | `https://pgportal.gov.in/` | 2026-12-27 | 180d |
| CCPD Disability Rights Portal | Ministry of Social Justice & Empowerment | National (RPwD Act 2016) | `https://ccpdcourt.gov.in/` | 2026-12-27 | 180d |
| NDMA SACHET Early Warning Portal | NDMA | National / State alerts | `https://sachet.ndma.gov.in/` | 2026-12-27 | 7d |
| Zonal Circular Archive Snapshot (stale demo) | Indian Railways (archive ref) | National / Regional Zones | `https://www.indianrail.gov.in/` | 2026-12-01 | 7d |
| Regional Advisory Bulletin (unavailable demo) | Regional Railway Division Portal | Regional / Divisional | `https://contents.irctc.co.in/` | 2026-12-18 | 7d |

## Update Process
1. **Quarterly statutory review (180-day SLA):** Re-verify HTTPS reachability, jurisdiction scope, and policy wording for RailMadad, IRCTC, Divyangjan, CPGRAMS, and CCPD sources, then update `lastVerified` in `catalog.js`.
2. **Weekly operational review (7-day SLA):** Operational disruption and disaster alert references expire after 7 days relative to `NAVIGATOR_META.referenceDate`. Update or retire entries rather than leaving expired notices unmarked.
3. **Unavailable sources & station desks:** When a source cannot be fetched, set `retrievalStatus: 'unavailable'` instead of silently showing cached notices as current. When a station desk phone number cannot be verified from an official source, keep `stationDeskLabel: null` and `stationContactStatus: 'unavailable'` so the UI routes passengers to Helpline `139`, ERSS `112`, NTES, and RailMadad.
4. **Duplicate notices:** Maintain consistent `stationCode`, `serviceStatus`, `corridor`, and `effectiveDate` fields so `deduplicateNotices` groups duplicates while preserving grouped IDs for auditability.

## Limitations & Safeguards
- **No real-time train status feed:** Civic Help Setu does not connect to a live NTES, CRIS, or Indian Railways feed. It never claims live running status, confirmed cancellations, platform changes, seat availability, or refund payout timelines.
- **Illustrative station scenarios:** Station advisory entries carry `dataOrigin: 'illustrative_reference'` and exist to verify filtering, cancelled-service guidance, duplicate grouping, stale-data warnings, and unavailable-contact/source fallbacks.
- **No server submission & data minimisation:** Local notes stay inside the browser (`localStorage` with in-memory fallback) and automatically redact PNR numbers, phone numbers, emails, Aadhaar/PAN, OTPs, UPI handles, and rail reference codes before saving or exporting.
- **Language parity:** English is the verified baseline; Hindi and Marathi provide starter translations with automatic fallback to English for any untranslated key.

## Verification Commands
```bash
npx vitest run src/features/railwayDisruptionSupport src/learn/LearnRoutes.test.jsx
npx eslint src/features/railwayDisruptionSupport src/learn/routes/railway-disruption-passenger-support-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/railwayDisruptionSupport src/learn/routes/railway-disruption-passenger-support-navigator.js
```
