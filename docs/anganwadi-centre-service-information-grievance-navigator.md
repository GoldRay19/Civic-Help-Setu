# Anganwadi Centre Service Information and Grievance Navigator (`#7865`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/anganwadi-centre-service-information-grievance-navigator`
  - Registry file: [`src/learn/routes/anganwadi-centre-service-information-grievance-navigator.js`](../src/learn/routes/anganwadi-centre-service-information-grievance-navigator.js)
  - Automatically registered by `src/learn/LearnRoutes.jsx` with zero edits to shared hot files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/components/RouteMetadata.jsx`, `src/pages/Services.jsx`, or `src/locales/*.json`).
- **Feature directory:** [`src/features/anganwadiCentreServiceNavigator/`](../src/features/anganwadiCentreServiceNavigator/)
  - `catalog.js` — Verified static catalog grounded in Mission Saksham Anganwadi & Poshan 2.0 / erstwhile ICDS, PIB helpline transition (`14408` → `1515` effective `2025-11-01`), ISRO NRSC Bhuvan Anganwadi Geoportal, Poshan Tracker & Helpdesk, CPGRAMS, Mission Shakti, SHe-Box, NFSA 2013, and State/UT WCD portals (with explicit `[OUTDATED]`, `[CONFLICT]`, `[INCOMPLETE]`, and `[UNAVAILABLE]` flags).
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; blocks upload/photo keys and redacts Aadhaar, PAN, EPIC, Passport, phone, email, OTP/PIN/secrets, bank/IFSC/UPI/card details, RCH/MCTS/Poshan/beneficiary/ration card/grievance IDs, DOB, labeled child/mother/guardian/worker names, and lat/lng coordinates.
  - `schema.js` — Strict validators for ISO calendar dates, official HTTPS URLs (`.gov.in`, `.nic.in`, exact hosts `poshantracker.in`, `www.poshantracker.in`, `support.poshantracker.in`, `awc.tgwdcw.in`), catalog source records, and unsent grievance preparation drafts.
  - `engine.js` — Pure deterministic logic for 180-day freshness evaluation, source filtering and health counts, service category filtering (3 direct AWC + 3 NHM convergence services), jurisdiction guidance with fallback, tiered grievance escalation routing (including special SHe-Box block), and low-bandwidth plain-text exports.
  - `storage.js` — Consent-gated `localStorage` (`chs_anganwadi_centre_service_navigator_v1`) with zero writes before opt-in, pre-save redaction, one-click purge, corrupted-data recovery, and in-memory fallback.
  - `NavigatorPanels.jsx` — Accessible UI panels displaying source URLs, last-verified dates, jurisdiction chips, and non-color-only text status tags.
  - `AnganwadiCentreServiceNavigator.jsx` — Responsive, keyboard-accessible navigator reusing `StandardPageHeader` and `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), with a low-bandwidth text-first mode toggle, offline notice, skip link, and roving-tabindex ARIA tablist.
  - `workspace.css` — Mobile-first, low-bandwidth stylesheet (`acsn-` prefix), zero external fonts/images/assets, ≥44px touch targets, `:focus-visible`, `prefers-reduced-motion`, and `@media print`.

## Scope Boundaries & Non-Goals
- **No fabricated live data:** Opening hours, daily meal stock, worker names/phone numbers, and guaranteed complaint SLAs are intentionally omitted and marked `[UNAVAILABLE]` or `[INCOMPLETE]`.
- **Independent guide:** Civic Help Setu is not a government portal, does not file grievances on behalf of users, and does not guarantee outcomes.
- **No unnecessary sensitive data:** Zero child names, DOBs, Aadhaar/RCH/ration card IDs, medical details, photos, or file uploads are accepted or stored.
- **Workplace sexual harassment route:** Selecting that issue blocks draft entry in this guide and links directly to the official SHe-Box portal (`https://shebox.wcd.gov.in/`).

## Authoritative Sources Verified
Reviewed `2026-12-30` (with State/UT portal entries retaining their verified `2026-12-29` review dates and Delhi WCD flagged `[OUTDATED]` at `2025-11-10`):
- `https://wcd.gov.in/` — MoWCD (Saksham Anganwadi & Poshan 2.0, six core services)
- `https://pib.gov.in/` — PIB (POSHAN & PMMVY toll-free helpline transition: `14408` → `1515` effective `2025-11-01`)
- `https://bhuvan-app1.nrsc.gov.in/anganwadi/` — ISRO NRSC Bhuvan Anganwadi Geoportal
- `https://www.poshantracker.in/` — Poshan Tracker Official Portal
- `https://support.poshantracker.in/` — Poshan Tracker Helpdesk & Support
- `https://pgportal.gov.in/` — CPGRAMS Public Grievance Portal
- `https://shakti.gov.in/` — Mission Shakti Portal
- `https://shebox.wcd.gov.in/` — SHe-Box Portal (workplace sexual harassment complaints only)
- `https://www.indiacode.nic.in/` — National Food Security Act, 2013
- `https://nfsa.gov.in/` — NFSA Official Portal
- `https://awc.tgwdcw.in/` — Telangana Anganwadi Information System
- `https://womenchild.maharashtra.gov.in/`, `https://icds.gov.in/`, `https://balvikasup.gov.in/`, `https://dwcd.karnataka.gov.in/`, `https://wcd.gujarat.gov.in/`, `https://wcd.rajasthan.gov.in/`, `https://wcd.kerala.gov.in/`, `https://wcd.odisha.gov.in/`
- `https://wcd.delhi.gov.in/` (`[OUTDATED]`, last verified `2025-11-10`)
- `https://state.bihar.gov.in/socialwelfare` (`[CONFLICT]`, district notice variance)
- `https://www.india.gov.in/official-website-states-and-union-territories` (`[INCOMPLETE]` fallback directory)

## Source Maintenance Process
1. Re-verify every source URL and programme notice before 180 days elapse from `lastVerifiedAt`.
2. Update `ruleVersion`, `lastVerifiedAt`, and `GUIDE_META.referenceDate` together when re-checking.
3. Mark stale sources `outdated`, differing state/district notices `conflicting`, unprofiled jurisdictions `incomplete`, and non-live data `unavailable` — never guess local schedules or contacts.

## Verification Commands
```bash
npx vitest run src/features/anganwadiCentreServiceNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/anganwadiCentreServiceNavigator src/learn/routes/anganwadi-centre-service-information-grievance-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/anganwadiCentreServiceNavigator src/learn/routes/anganwadi-centre-service-information-grievance-navigator.js
npm run build
```
