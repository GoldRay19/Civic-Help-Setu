# Public Geospatial Data Licence & Reuse Permission Decision Guide

**Route:** `/learn/public-geospatial-data-licence-guide`  
**Issue:** `#6214`  
**Registration:** `src/learn/routes/public-geospatial-data-licence-guide.js` (auto-discovered by `src/learn/LearnRoutes.jsx` — no changes to `src/App.jsx` required).

## Overview
This decision-support guide helps citizens, researchers, and civic developers review official licence metadata, compare reuse permissions side by side, detect missing/contradictory/stale licence records, generate text-only compliant attribution examples, prepare source-linked clarification checklists, check location privacy risks, and maintain an audit trail of corrections.

## Architecture & Source Separation
- `catalog.js` keeps three distinct deep-frozen structures:
  - `SOURCE_RECORDS`: factual provenance, authority/custodians, licence names/versions, separate dataset vs. licence dates, structured permissions, link/availability status, and verified `https://` URLs.
  - `EDITORIAL_EXPLANATIONS`: plain-language summaries stored separately with mandatory `humanReview` metadata (`reviewed_current`, `pending_review`, `needs_re_review`).
  - `INITIAL_AUDIT_TRAIL`: immutable history of superseded records, stale-review flags, custodian conflicts, and simulated expired links.
- `licenceEngine.js` provides pure, deterministic helpers for strict UTC date parsing, freshness checks (180-day threshold), contradiction detection, multi-custodian conflict analysis, reuse classification, mashup compatibility checks, text-only attribution generation, PII-minimised clarification drafts, formula-safe CSV/JSON export with FNV-1a digest, and local audit entry validation.
- `storage.js` persists user-only local acknowledgements, checklist checkboxes, and `local_draft` proposed corrections in `localStorage` without mutating frozen source records.

## Verified Source Provenance
Every `official_reference` record links strictly to verified `https://` URLs:

| Record ID | Authority / Source | Verified URL(s) |
| --- | --- | --- |
| `in-lgd-godl` | Ministry of Panchayati Raj / GODL-India | `https://lgdirectory.gov.in/`, `https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf`, `https://data.gov.in/government-open-data-license-india` |
| `in-bhoonidhi-eo-coarse` | NRSC / ISRO Bhoonidhi (5 m+ GSD) | `https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html`, `https://www.isro.gov.in/media_isro/pdf/IndianSpacePolicy2023.pdf`, `https://bhoonidhi-api.nrsc.gov.in/download` |
| `in-bhoonidhi-eo-highres` | NRSC / ISRO & NSIL (< 5 m GSD) | `https://bhoonidhi.nrsc.gov.in/bhoonidhi/home.html`, `https://www.isro.gov.in/media_isro/pdf/IndianSpacePolicy2023.pdf` |
| `in-soi-online-maps` | Survey of India Online Maps Portal | `https://onlinemaps.surveyofindia.gov.in/`, `https://www.surveyofindia.gov.in/` |
| `in-bhuvan-thematic` | NRSC / ISRO Bhuvan (intentionally stale >180d) | `https://bhuvan.nrsc.gov.in/`, `https://bhuvan-vec1.nrsc.gov.in/` |
| `in-ngp-2022` | DST National Geospatial Policy, 2022 (S.O. 6095(E)) | `https://dst.gov.in/`, `https://www.surveyofindia.gov.in/` |
| `uk-ogl-v3` | UK National Archives OGL v3.0 (comparison reference) | `https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/` |

Four clearly labelled `illustrative_demo` records (`in-ngp-2021-superseded`, `demo-multi-custodian-drainage`, `demo-missing-contradictory`, `demo-expired-portal-mirror`) exercise superseded lineage, multi-custodian conflicts, missing/contradictory metadata, and expired/unavailable links without inventing real agency claims.

No government emails, phone numbers, officer names, SLAs, or guaranteed approvals are fabricated.

## Configuration & Thresholds
Thresholds live in `VERIFICATION_POLICY` (`src/features/geospatialLicenceGuide/catalog.js`):
- `staleThresholdDays`: `180` (records older than 180 days are flagged `stale`)
- `warningThresholdDays`: `120` (records at 120–180 days are flagged `due_soon`)
- `maxComparisonItems`: `4` (side-by-side comparison cap)
- `schemaVersion`: `1.0.0`

## Manual Review Responsibilities
1. **Plain-language legal summaries:** Any change to `licenceTextExcerpt` or `EDITORIAL_EXPLANATIONS` must start at `humanReview.status: 'pending_review'` until a human reviewer verifies it against the official Gazette/EULA URL.
2. **No silent date bumps:** Never update `lastVerifiedDate` without inspecting the live portal URL, licence version, dataset edition date, and attribution rules.
3. **Superseded policies/licences:** Never overwrite or delete an older record. Set `revisionStatus: 'superseded'`, add `supersededById`, and append an audit entry to `INITIAL_AUDIT_TRAIL`.
4. **Conflicting custodians:** When multiple custodians disagree on access tier or licence terms, record both custodian entries verbatim and keep `reusePermissions` conservative until written owner clarification resolves authority.

## Privacy & Security Safeguards
- Reuses `safeHttpUrl` and `sanitizePlainText` from `src/utils/safeContent.js`; only `https://` links are rendered as external anchors (`rel="noopener noreferrer"`).
- Reuses `minimizeForExternal` and `redactPersonalData` from `src/utils/dataMinimization.js` inside clarification drafts, local privacy checks, and proposed audit corrections to strip emails, phone numbers, Aadhaar, PAN, tokens, and precise lat/lng coordinate pairs.
- CSV downloads neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR prefixed with `'`).
- No protected map tiles, contours, crests, or logos are reproduced; attribution output is text only.
- Passes strict DOM/HTML security linting (`eslint.security.config.js`).

## How Maintainers Verify Content & Run Checks
```bash
npx vitest run src/features/geospatialLicenceGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/geospatialLicenceGuide src/learn/routes/public-geospatial-data-licence-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/geospatialLicenceGuide src/learn/routes/public-geospatial-data-licence-guide.js
npm run build
```
