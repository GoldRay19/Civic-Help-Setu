# Public Drainage Outfall Pollution Complaint & Inter-Agency Escalation Navigator (`#6446`)

## Overview
- **Issue**: `#6446` — `[NSOC26][level3][feature] Public Drainage Outfall Pollution Complaint and Inter-Agency Escalation Navigator`
- **Route**: `/learn/drainage-outfall-pollution-navigator` (auto-discovered via [`src/learn/routes/drainage-outfall-pollution-navigator.js`](../src/learn/routes/drainage-outfall-pollution-navigator.js); zero edits to shared files such as `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*.json`)
- **Feature Module**: [`src/features/drainageOutfallPollutionNavigator/`](../src/features/drainageOutfallPollutionNavigator/)
- **Schema Version**: `1.0.0`
- **Ruleset Reviewed**: `2026-12-29` (`2026.12.29-r1`)

## What This Workflow Does (and Does Not Do)
This guided, privacy-conscious, WCAG-accessible civic workflow helps residents:
1. Identify the responsible municipal, pollution-control (SPCB/PCC), basin (NMCG/WRD), industrial-estate/CETP, culvert (NHAI/Railways), or drinking-water authority across **10 states/UTs plus a national fallback (`OTHER`)** without hard-coding one locality.
2. Check **escalation dependencies** across 7 stages (safe public-vantage documentation → parallel ULB + SPCB complaints → inter-agency handoff confirmation → State portal / CPGRAMS / NMCG → RTI Act, 2005 record request → NGT / legal aid).
3. Follow **safe evidence guidance** tailored to polluted outfalls, foam/odour/chemical sheen, blocked discharge points, recurring contamination, untreated sewage bypass, and acute hazards, alongside **Schedule VI (EP Rules, 1986)** baseline reference benchmarks.
4. Keep **local-only case notes**, automatically redact sensitive personal data and high-precision GPS pins, validate masked docket references, preview non-submitted complaint drafts, and export safe **JSON / CSV (CWE-1236 formula-neutralized) / TXT** files.
5. Inspect **dated official sources and public status links** with transparent freshness states (`verified`, `aging`, `stale`, `expired`, `conflicting`, `missing`, `unavailable`) and bilingual plain-language glossary (`en` / `hi`).

### Explicit Non-Claims & Boundaries
- Civic Help Setu **does NOT submit complaints**, connect to live government status APIs, sample/test water, determine legal violations, or verify eligibility.
- State-specific complaint fees and fixed resolution SLAs are **never invented**; uncertain items are marked `varies_by_state`, `not_published_nationally`, `unavailable`, or directed to the official Citizen Charter.
- Local case records strictly forbid `officiallySubmitted: true` and `officiallyVerified: true`.

## Non-Duplication With Companion Workflows
Existing Civic Help Setu routes cover distinct parts of the drainage lifecycle and are cross-linked directly inside the Routing tab:
- `/learn/municipal-drainage-outfall-directory` (`#5629`) — normalized asset/maintenance responsibility directory & editorial review log.
- `/learn/sewer-overflow-reporting` — sewer overflow incident log & closure checks.
- `/learn/drainage-catchment-desilting-explorer` — pre-monsoon catchment desilting accountability.
- `/learn/municipal-drain-cleaning-schedule-missed-service-complaint` — ward cleaning schedules & missed-service prep.
- `/learn/wetland-waterbody-encroachment-reporting` (`#7318`) — wetland/waterbody encroachment mapping & reporting.
- `/learn/drinking-water-quality-navigator` — drinking-water contamination overlap.

## Official Sources & Verification Policy
- Every external link is gated through `safeOfficialHttpsUrl()` (`privacy.js`), requiring HTTPS on an allowlisted official domain (blocking HTTP, `javascript:`, credentials, localhost, IP literals, URL shorteners, and unlisted hosts).
- Core sources verified on `2026-12-29` include India Code (`indiacode.nic.in` — Water Act, 1974), Gazette of India (`egazette.gov.in` — Water Amendment Act, 2024 applicability note), MoEFCC (`moef.gov.in` — EP Rules 1986 Sch. VI), CPCB (`cpcb.gov.in` — NWMP), CPGRAMS (`pgportal.gov.in`), Swachhata-MoHUA / SBM-Urban (`swachh.city`, `sbmurban.org`), NMCG (`nmcg.nic.in`), DoWR (`jalshakti-dowr.gov.in`), RTI Online (`rtionline.gov.in`), NGT (`greentribunal.gov.in`), and state PCB/grievance portals (MPCB, DPCC, KSPCB Karnataka, TNPCB, UPPCB/Jansunwai, GPCB, WBPCB/OCMMS, RSPCB, HPPCB/eSamadhan, KSPCB Kerala).
- Freshness thresholds relative to `referenceDate` (`2026-12-29`):
  - `<= 90 days`: `verified`
  - `91–180 days`: `aging` (e.g., `src-indiawris`, `2026-08-15`)
  - `181–365 days`: `stale` (e.g., `src-nhai-culvert`, `2026-04-10`)
  - `> 365 days`: `expired` (e.g., `src-railmadad`, `2025-10-01`)
  - Missing URL/date: `missing` (e.g., `src-legacy-ulb-link`)
  - Overlapping/future-dated: `conflicting` (e.g., `src-stp-overlap-notice`)
  - No unified live API: `unavailable` (e.g., `src-live-outfall-api`)

### Note on Water (Prevention and Control of Pollution) Amendment Act, 2024
Under Article 252 of the Constitution, the 2024 Amendment Act applies directly to **Rajasthan, Himachal Pradesh, and Union Territories** (reflected as `applicable_direct`), while other states require an Assembly resolution (`depends_on_state_resolution`). Always confirm current adoption status via the respective State Gazette.

## Privacy, Retention & Sample Data
- All notes, checklist progress, and routing preferences persist strictly locally under `chs.drainage_outfall_pollution_navigator.v1` in `localStorage` with corrupt-payload recovery and SSR/private-mode in-memory fallback.
- Optional approximate coordinates are bounded to India and capped at **3 decimal places (~110 m)**; 4+ decimal GPS strings inside free text are automatically redacted.
- Automatic pattern redaction scrubs Aadhaar-like numbers, PAN, emails, UPI IDs, phone numbers, OTPs/passwords/tokens, bank/IFSC strings, and labeled private names before saving and draft generation.
- `validateMaskedReference()` rejects raw PII and unmasked 9+ digit tracking numbers.
- `SYNTHETIC_SAMPLE_CASES` contain **zero real personal data** and are visibly labeled `Illustrative Sample — Synthetic`.

## Update Cadence
1. Re-verify HTTPS reachability, domain validity, and rule/Gazette versions every **90 days**.
2. Update `lastVerifiedDate`, `ruleVersion`, and `catalogStatus` in `src/features/drainageOutfallPollutionNavigator/catalog.js`.
3. Re-run tests, lint, security lint, and production build.

## Verification Commands
```bash
npx vitest run src/features/drainageOutfallPollutionNavigator src/learn/LearnRoutes.test.jsx
npx eslint src/features/drainageOutfallPollutionNavigator src/learn/routes/drainage-outfall-pollution-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/drainageOutfallPollutionNavigator src/learn/routes/drainage-outfall-pollution-navigator.js
npm run build
```
