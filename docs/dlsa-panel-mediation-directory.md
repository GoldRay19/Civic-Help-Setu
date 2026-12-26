# DLSA Panel Lawyer & Mediation Service Directory (#6238)

A conflict-free, privacy-first directory of District Legal Services Authorities (DLSAs), State authorities, anonymized panel roster version histories, mediation camp date/venue changes, Section 12 eligibility rules, official application/complaint channels, plain-language service terms, and printable non-sensitive preparation sheets.

## Route & Files

- **Route**: `/learn/dlsa-panel-mediation-directory` (auto-discovered via `src/learn/routes/dlsa-panel-mediation-directory.js` — no edits to `src/App.jsx` or shared navigation files)
- **Data & Fixtures**: `src/features/dlsaDirectory/data.js`
- **Domain Engine**: `src/features/dlsaDirectory/engine.js`
- **UI & Print Styles**: `src/features/dlsaDirectory/Directory.jsx`, `src/features/dlsaDirectory/directory.css`
- **Tests**:
  - `src/features/dlsaDirectory/engine.test.js` (unit tests)
  - `src/features/dlsaDirectory/Directory.test.jsx` (integration tests)
  - `src/features/dlsaDirectory/Directory.ssr.test.jsx` (SSR & route-uniqueness check)

## Data Provenance & Non-Fabrication Policy

1. **Authoritative Source Links Only**
   - Every official URL in `data.js` points to an existing verified `.gov.in` / `.nic.in` portal reference in this repository (`nalsa.gov.in`, `nalsa.gov.in/lsams/`, `indiacode.nic.in`, `legalservices.maharashtra.gov.in`, `pune.dcourts.gov.in`, `upslsa.up.nic.in`, `lucknow.dcourts.gov.in`, `kslsa.kar.nic.in`, `www.tnlegalservices.tn.gov.in`, `wbslsa.bangla.gov.in`, `delhihighcourt.nic.in`, `112.gov.in`, `missionshakti.wcd.gov.in`).
   - All URLs pass `safeHttpUrl()` (only `http:` / `https:` with no embedded credentials).
2. **Explicit Provenance Fields**
   - Facilities, panel roster versions, mediation camps, and eligibility rules explicitly store `jurisdiction`, `sourceUrl`, `publicationDate`, `effectiveDate`, and `lastVerifiedDate`.
3. **Never Fabricate Missing Government Facts**
   - Unpublished local landlines, street room numbers, emails, office hours, state income ceilings, and personal advocate listings are explicitly marked `Not published` / `null` — never guessed.
4. **Strict Separation of Official Panels vs. Private Advertising**
   - `validateDirectoryRecord()` and `filterFacilities()` reject any record whose `listingType` is not `OFFICIAL_PANEL_LISTING`.
   - Quarantined private advertising examples live in a separate constant (`EXCLUDED_PRIVATE_AD_EXAMPLES`) and render strictly inside the excluded policy section.
5. **Privacy & Zero-Document Collection**
   - No file upload inputs (`input[type="file"]`) and no case-facts forms exist.
   - `scanSensitiveInput()` warns users immediately if search inputs contain Aadhaar, PAN, phone, email, IFSC, or OTP/password patterns.
   - Checklist progress stays in memory only and clears on refresh.

## Editorial Review & Maintenance Procedures

### Updating a Facility or Panel Roster Revision
1. Open the authoritative SLSA/DLSA `.gov.in` or `.nic.in` circular.
2. In `src/features/dlsaDirectory/data.js`, **mark the previous roster version `status: 'superseded'`** and append a new version object (do not delete prior versions so revision history remains auditable).
3. Populate `publishedDate`, `effectiveDate`, `effectiveTo`, `lastVerifiedDate`, `sourceUrl`, `changeSummary`, and anonymized `seatCounts` (never add personal lawyer phone numbers or private addresses).
4. Re-check `linkHealth` (`healthy`, `redirected`, `broken`, `timeout`, `unchecked`, `unavailable`) and update `checkedDate`.

### Recording District Boundary Changes / Reorganisations
1. Add an entry to `DISTRICT_BOUNDARY_CHANGES` with `previousDistrict`, `successorDistricts`, `redirectTargetDistrict`, `effectiveDate`, `publicationDate`, `lastVerifiedDate`, `aliases`, `summary`, and the authoritative `sourceUrl`.
2. Ensure the corresponding DLSA facility record exists for the successor district.
3. Add a unit test verifying lookups before, on, and after `effectiveDate`.

### Freshness Thresholds
- General directory & mediation camp records: flagged `stale` after **90 days** (`DIRECTORY_STALE_AFTER_DAYS`).
- Panel lawyer rosters: flagged `stale` after **180 days** (`ROSTER_STALE_AFTER_DAYS`), or `expired` immediately once `effectiveTo` is in the past.

## Verification

```bash
npx vitest run src/features/dlsaDirectory/engine.test.js src/features/dlsaDirectory/Directory.test.jsx src/features/dlsaDirectory/Directory.ssr.test.jsx src/learn/LearnRoutes.test.jsx
npx eslint src/learn/routes/dlsa-panel-mediation-directory.js src/features/dlsaDirectory/
npm run lint:security
npm run build
```
