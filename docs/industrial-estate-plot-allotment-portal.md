# Government Industrial Estate Plot Allotment & Infrastructure Service Disclosure Portal (`#6218`)

## Overview
- **Issue**: `#6218` — `[NSOC26][level3][feature] Government Industrial Estate Plot Allotment and Infrastructure Service Disclosure Portal`
- **Route**: `/learn/industrial-estate-plot-allotment-portal` (auto-discovered by `src/learn/LearnRoutes.jsx` via [`src/learn/routes/industrial-estate-plot-allotment-portal.js`](../src/learn/routes/industrial-estate-plot-allotment-portal.js) with **zero** edits to `src/App.jsx`, `Navbar.jsx`, `Services.jsx`, or `src/locales/*.json`)
- **Feature Directory**: [`src/features/industrialEstatePlotPortal/`](../src/features/industrialEstatePlotPortal/)
- **Schema Version**: `1.0.0`

## Scope & Relationship to `#5632`
This portal focuses specifically on **plot allotment disclosures** (published eligibility, application windows, linked corrigenda/deadline extensions, revised criteria, cancelled allotments, phased release blocks, plot inventory guards, fees/deposits/refund rules, checklists, unit-normalized comparisons, and allotment + utility grievance channels). It is distinct from and does not modify `#5632` (`src/features/industrialEstateUtilityMap/`), which tracks ongoing common utility maintenance contracts and outage accountability.

## Data Provenance & Separation Rules
Every estate entry strictly separates two top-level objects:
1. **`sourceRecord` (`[Official Source Record]`)** — Must explicitly contain:
   - `jurisdiction` (ISO-style state code, e.g. `IN-MH`, `IN-GJ`, `IN-TN`, `IN-KA`, `IN-UP`, `IN-RJ`)
   - `sourceUrl` (verified HTTPS `.gov.in` or `.nic.in` URL)
   - `effectiveDate` (ISO `YYYY-MM-DD`)
   - `publicationDate` (ISO `YYYY-MM-DD`)
   - `lastVerifiedDate` (ISO `YYYY-MM-DD`)
   - Separate infrastructure entries for all 5 dimensions: `water`, `power`, `road`, `drainage`, and `waste`
   - Policy-linked `eligibilityCriteria`, `allotmentCriteria`, `feesAndDeposits`, and `notices` version chains
2. **`editorialExplanation` (`[Editorial Explanation]`)** — Plain-language guidance, summary, `manualReviewOwner`, and `lastReviewedAt`. Editorial text is never mixed into official source rules.

> **Illustrative Reference Notice:** All bundled entries in `catalog.js` carry `recordOrigin: 'illustrative_reference'` and point to real state `.gov.in`/`.nic.in` parent portals. They demonstrate schema, freshness, cancellation, revision, and phasing behaviors and are **not** live allotment offers. Always confirm live plot counts, deadlines, and tariffs on the linked official authority portal.

## Configuration
Default thresholds live in `DEFAULT_CONFIG` in [`engine.js`](../src/features/industrialEstatePlotPortal/engine.js):

| Setting | Default | Purpose |
| --- | --- | --- |
| `inventoryStaleAfterDays` | `90` | Days after which published plot counts are withheld and flagged `stale_inventory` |
| `policyStaleAfterDays` | `180` | Days after which estate policy/infrastructure records are flagged `stale_source` |
| `reviewDueSoonDays` | `30` | Window before staleness threshold to show `review_due_soon` |
| `defaultAsOfDate` | `'2026-12-26'` | Explicit reference date used for deterministic window and staleness evaluation |
| `defaultAreaUnit` | `'sqm'` | Default display unit (`sqm`, `sqft`, `acre`, `hectare`) |
| `allowedOfficialDomainSuffixes` | `['.gov.in', '.nic.in']` | Allowlist for validating authoritative portal URLs |

The React component also accepts `catalogLoader`, `initialAsOfDate`, and `initialLoadState` props for integration testing and custom data injection.

## Privacy Safeguards
- **Zero private records**: Never collect, store, display, or export applicant names, allottee names, application IDs, PAN, Aadhaar, GSTIN, CIN, Udyam numbers, bank details, IFSC/UPI, individual lease amounts, or personal phone/email contacts.
- **Automated enforcement (`privacy.js`)**:
  - `findForbiddenPrivateKeys()` recursively rejects disallowed fields during record validation.
  - `redactSensitiveText()` masks PAN, GSTIN, CIN, Udyam, Aadhaar, emails, Indian mobile numbers, IFSC codes, and bearer tokens.
  - `stripForbiddenPrivateKeys()` sanitizes downloaded JSON notice summaries.
  - `sanitizeCsvCell()` neutralizes spreadsheet formula injection (CWE-1236) prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Browser-only checklist state**: Pre-application document and post-allotment obligation ticks, selected comparison IDs, and preferred area unit are saved locally via `localStorage` with an automatic in-memory fallback (`storage.js`). Nothing is transmitted to any backend.

## Maintainer Review & Source Update Workflow
1. **Verify official notice**: Open the authority's HTTPS `.gov.in` / `.nic.in` portal and locate the active circular, corrigendum, extension, revised criteria, or cancellation order.
2. **Append versioned notices (do not overwrite history)**:
   - Keep the previous notice in `sourceRecord.notices`.
   - Add a new notice object with incremented `version`, matching `noticeSeriesId`, and `supersedesNoticeId` pointing to the prior notice ID.
   - Populate `diff` entries (`{ field, before, after }`) and update `effectiveDate`, `publicationDate`, `lastVerifiedDate`, and `sourceUrl`.
3. **Update inventory honestly**:
   - Only set `publishedPlotInventory.availablePlots` when the authority publishes a current count, and record the exact verification date.
   - If counts are not published, set `publishedPlotInventory: null` (never substitute `0`).
4. **Update broken or unavailable links**:
   - If a deep link returns HTTP 404/error, mark `linkStatus: 'broken'` and/or `retrievalStatus: 'unavailable'` so the portal flags it prominently and withholds stale counts with recovery guidance.
5. **Run automated checks** before opening a PR (see Verification below).

## Review Cadence & Responsibilities
- **Plot Inventory Counts**: Verify at least every 90 days (or weekly during active allotment windows).
- **Policy, Eligibility, Fee & Refund Rules**: Verify at least every 180 days or upon publication of any corrigendum/GO.
- **Official Links & Grievance Portals**: Monthly link-health check.
- **Editorial Explanations**: Confirm plain-language accuracy whenever a new notice version supersedes an earlier one; record `manualReviewOwner` and `lastReviewedAt`.

## Verification
```bash
npx vitest run src/features/industrialEstatePlotPortal/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/industrialEstatePlotPortal/ src/learn/routes/industrial-estate-plot-allotment-portal.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/industrialEstatePlotPortal/ src/learn/routes/industrial-estate-plot-allotment-portal.js
npm run build
```
