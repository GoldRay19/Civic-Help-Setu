# Fisheries Landing Centre Ice, Auction and Cold-Chain Facility Status Directory

Issue: `#6204`  
Route: `/learn/fisheries-landing-centre-directory`

## Architecture & File Isolation

Registered automatically via `src/learn/routes/fisheries-landing-centre-directory.js` through `src/learn/LearnRoutes.jsx`, avoiding edits to shared routing or catalogue files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`).

Module layout under `src/features/fisheriesLandingCentreDirectory/`:
- `schema.js` — Facility categories, statuses, source layers, multilingual labels (`en`, `hi`, `ta`, `ml`, `bn`, `or`), strict ISO date parser (`parseIsoDate`), HTTPS `.gov.in`/`.nic.in` source URL validation, prohibited PII key detection, free-text PII redaction, formula-safe CSV escaping, maintenance notice validator, and record normalizer.
- `catalog.js` — Representative dataset linking illustrative landing centres to districts, responsible authorities, and verified `.gov.in` portals already indexed in Civic Help Setu (covering partial ice-plant closure, stale verification, conflicting status reports, withheld cold-chain capacity, superseded/replacement records, unavailable upstream source, and separated private vendor listings).
- `directoryEngine.js` — Pure logic for freshness/stale-data assessment (`30`-day default threshold), independent per-facility status aggregation (closed ice plant does not close the landing centre), official cold-chain capacity gating, conflicting status detection, multi-facet filtering, jurisdiction-specific issue routing, PII-redacted draft creation, steward authorization & edit history with mandatory correction reason, low-bandwidth plain-text sheet generation, and formula-safe CSV export.
- `storage.js` — SSR-safe `localStorage` persistence (`civic_setu_fisheries_landing_centre_directory_v1`) with corrupt-data recovery and reset support.
- `FisheriesLandingCentreDirectory.jsx` & `directory.css` — Accessible, responsive, theme-aware React workspace with keyboard `tablist` navigation, low-bandwidth mode, `@media print` sheet formatting, and simulated `loading`, `error`, `unavailable`, and `empty` recovery states.

## Data Provenance & Manual Review Responsibilities

- **Verified official links**: Department URLs (`dof.gov.in`, `fisheries.kerala.gov.in`, `fisheries.tn.gov.in`, `fisheries.goa.gov.in`, `fisheries.odisha.gov.in`, `wbfisheries.wb.gov.in`, `fisheries.py.gov.in`) match existing repository records in `src/data/recordWorkspaces/fisherfolk-seasonal-support.js`.
- **No fabricated government facts**: Individual facility statuses, capacities, maintenance schedules, and private vendor rows are explicitly marked `isIllustrative: true` in the catalog and UI. Before production use, authorized district stewards must replace illustrative entries with verified official notices.
- **Explicit metadata fields**: Every landing-centre record includes `jurisdiction`, `sourceUrl`, `effectiveDate`, `publicationDate`, and `lastVerifiedAt`.
- **Editorial separation**: Editorial guidance appears inside a visually distinct dashed container separate from official facility facts; private vendor listings are hidden by default and labeled `Not government verified`.

## Updating Sources & Configuration

1. Add or update records in `catalog.js` (or feed normalized records into `parseCentreCatalog`).
2. Ensure every `sourceUrl` uses HTTPS on a `.gov.in` or `.nic.in` domain.
3. Update `effectiveDate`, `publicationDate`, and `lastVerifiedAt` in strict `YYYY-MM-DD` format.
4. For superseded records, retain the archived entry with `supersededBy: '<new-id>'` and set `supersedes: '<old-id>'` on the replacement record so audit history stays intact.
5. Configure the freshness threshold via `DEFAULT_STALE_AFTER_DAYS` / `DEFAULT_COLD_CHAIN_STALE_DAYS` in `schema.js` (defaults to `30` days).

## Privacy Safeguards

- Prohibited PII keys (`aadhaar`, `pan`, `otp`, `password`, `bankAccount`, `ifsc`, `biometric`, `medicalDiagnosis`, `personalPhone`, `homeAddress`, `vesselRegistrationPrivate`) are rejected by record validation and issue-draft creation.
- Free-text descriptions submitted in issue reports and steward notes are automatically scrubbed for 12-digit ID numbers, PANs, Indian mobile numbers, email addresses, and OTP/PIN/password sequences.
- Issue reports are stored strictly in the local browser (`localStorage`) as preparation drafts and are never transmitted to external servers.

## Verification

```bash
npx vitest run src/features/fisheriesLandingCentreDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/fisheriesLandingCentreDirectory src/learn/routes/fisheries-landing-centre-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/fisheriesLandingCentreDirectory src/learn/routes/fisheries-landing-centre-directory.js
npm run build
```
