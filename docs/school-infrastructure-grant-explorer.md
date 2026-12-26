# School Infrastructure Grant Utilization & Completion Certificate Explorer

Issue: `#6233`  
Route: `/learn/school-infrastructure-grant-explorer` (auto-discovered via `src/learn/routes/school-infrastructure-grant-explorer.js`)  
Feature directory: `src/features/schoolInfrastructureGrantExplorer/`

## Purpose & Scope

This module provides a source-linked, privacy-safe explorer for public school infrastructure
grants, sanctioned works, procurement notices, release stages, reported expenditure, and
independently verified completion certificates across five work categories: **classrooms**,
**sanitation**, **laboratories**, **ramps & accessibility**, and **drinking water**.

**Out of scope:** This explorer does **not** issue official audit findings, legal conclusions,
certification decisions, or submit government applications. Inconsistent totals, missing periods,
stale verification dates, and unavailable sources are visibly labeled as **Flagged for human
verification** in neutral, non-accusatory language.

## Data Provenance

> **Illustrative Reference Data Notice:** All official portal links use real HTTPS Indian
> government portals (`samagra.education.gov.in`, `udiseplus.gov.in`,
> `pmshrischools.education.gov.in`, `education.maharashtra.gov.in`,
> `schooleducation.karnataka.gov.in`, `tnschools.gov.in`, `eprocure.gov.in`, `gem.gov.in`).
> Individual grant IDs, order numbers, dates, and rupee amounts in `dataset.js` are explicitly
> marked `provenance: 'illustrative_reference'` and represent realistic workflow examples—not live
> government filings.

Every indexed record exposes explicit metadata:

- `jurisdiction`: `stateCode`, `stateName`, `district`, `block`, and `authorityName`
- `sourceMetadata.officialSourceUrl`: HTTPS-only authoritative portal link
- `sourceMetadata.publicationDate`: date the disclosure was published
- `sourceMetadata.effectiveDate`: date the sanction or amendment took effect
- `sourceMetadata.lastVerifiedDate`: date a maintainer last checked the source (stale after 90 days)
- `sourceMetadata.availability`: `available`, `partial`, or `unavailable`

## Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/school-infrastructure-grant-explorer.js` | Zero-conflict auto-discovered Learn route manifest |
| `src/features/schoolInfrastructureGrantExplorer/constants.js` | Categories, statuses, jurisdiction rules, national portals, missing-record query options, and plain-language glossary |
| `src/features/schoolInfrastructureGrantExplorer/privacy.js` | PII detection & redaction, HTTPS URL sanitization, formula-safe CSV escaping, and recursive privacy audit |
| `src/features/schoolInfrastructureGrantExplorer/dataset.js` | Illustrative multi-state reference dataset covering all 5 categories, multi-year works, revised sanctions, split funding, expenditure revisions, unpublished amounts, stale/unavailable records, and discrepancy examples |
| `src/features/schoolInfrastructureGrantExplorer/grantEngine.js` | Pure parsing, date/FY boundary logic, normalized school-code & alternate-name matching, validation & human-verification flagging, revision summaries, document timeline sorting, analytics aggregation, query draft builder, CSV/JSON export, and async state loader |
| `src/features/schoolInfrastructureGrantExplorer/Charts.jsx` | Accessible SVG bar charts (`role="img"`, `<title>`, `<desc>`, labeled values) paired with HTML summary tables |
| `src/features/schoolInfrastructureGrantExplorer/SchoolInfrastructureGrantExplorer.jsx` | Responsive, keyboard-navigable tabbed explorer UI with loading, empty, error, stale-data, and unavailable-source states |
| `src/features/schoolInfrastructureGrantExplorer/styles.css` | Dark/light theme-aware responsive styles reusing repository CSS custom properties |

## Key Safeguards & Data Rules

1. **Publication gating:** Sanctioned amounts, release stages, and expenditure figures are displayed only when `publicationStatus === 'published'` and the value is numeric. Unpublished entries display **"Not officially published"** and are excluded from chart/KPI sums rather than treated as `₹0`.
2. **Financial vs physical separation:** Reported expenditure (financial booking / UC) and independently verified physical completion (dated inspection records, measurement checks, provisional/final completion certificates) are displayed separately with distinct meters and verification flags.
3. **Human-verification flags (deterministic):**
   - Release tranche sum ≠ published `totalReleased`
   - `totalReleased` > current sanctioned amount
   - Reported expenditure > `totalReleased`
   - Split funding shares sum ≠ sanctioned amount
   - Missing financial-year reporting periods (explicit `missing` status or gap between min/max FY)
   - High reported expenditure (≥75%) without matching verified physical completion or CC
   - Missing sanction order, procurement notice, or completion certificate/inspection record
   - Stale verification (>90 days since `lastVerifiedDate`) or future document dates
   - Duplicate sanction order numbers across work items
   - Unavailable upstream sources or non-HTTPS links
4. **Revision history:** Both revised sanctions (original → revised amount + order reference + effective date) and corrected expenditure entries (`superseded` / `amended` / `under_review` / `current`) are preserved chronologically rather than silently overwritten.
5. **Privacy & security:**
   - Zero student, teacher, or staff personal data in the public dataset (verified by `auditRecordForPrivacy` in `privacy.test.js`).
   - Query builder runs strictly client-side with live PII redaction for Aadhaar, PAN, phone, email, IFSC, UPI, bank account, and student/staff ID patterns.
   - CSV export prefixes formula characters (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`.
   - Official links enforce HTTPS-only validation.

## Editorial Review Responsibilities & Maintenance Expectations

- **Editorial review owner:** Civic Help Setu Education Data Review Maintainers.
- **Review cadence:** Quarterly (every 90 days, aligned with `STALE_AFTER_DAYS = 90`).
- **Source update procedure:**
  1. Check the linked HTTPS official state/national portal for updated sanction orders, revised sanctions, procurement notices, tranche releases, utilization certificates, inspection records, or completion certificates.
  2. Never overwrite historical expenditure or sanction amounts. Append a new entry to `expenditure.revisions` or `sanction.revisions`, mark the prior entry `superseded` or `amended`, and record `publicationDate`, `effectiveDate`, `lastVerifiedDate`, and a factual reason.
  3. Validate new/updated records using `parseGrantRecord` and `auditRecordForPrivacy` before committing.
  4. If an upstream portal is offline or a field is not published online, set `availability: 'unavailable'` or `publicationStatus: 'not_published'` rather than inferring values.
  5. Update `GRANT_DATASET_METADATA.lastDatasetReviewDate` and `nextScheduledReviewDate`, then run the verification suite below.

## Verification

```bash
npx vitest run src/features/schoolInfrastructureGrantExplorer src/learn/LearnRoutes.test.jsx
npx eslint src/features/schoolInfrastructureGrantExplorer src/learn/routes/school-infrastructure-grant-explorer.js
npm run lint:security
npm run build
```
