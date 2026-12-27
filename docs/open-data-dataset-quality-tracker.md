# Government Open Data Dataset Quality Issue & Correction Request Tracker (`#6215`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/open-data-dataset-quality-tracker`
  - Registry file: [`src/learn/routes/open-data-dataset-quality-tracker.js`](../src/learn/routes/open-data-dataset-quality-tracker.js) (auto-discovered by `src/learn/LearnRoutes.jsx` with zero edits to `App.jsx`, `Navbar.jsx`, `RouteMetadata.jsx`, `diagnostics.js`, or shared locale files).
- **Feature directory:** [`src/features/openDataQualityTracker/`](../src/features/openDataQualityTracker/)
  - `catalog.js` — Frozen authoritative source catalogue entries, official feedback channels, policy references, issue categories, editorial statuses, seeded illustrative demo reports, and strictly separate `EDITORIAL_EXPLANATIONS`.
  - `qualityEngine.js` — Pure validation, CSV parsing (RFC-4180, BOM/CRLF/malformed/bounded large-file safe), schema drift detection, PII scanning & anonymization, SHA-256 checksums, duplicate issue signature grouping, strict public-status gating, date boundary checks, editorial queue transitions, and structured correction request generation (JSON & Markdown).
  - `storage.js` — Offline-first browser persistence with safe in-memory fallback (never persists raw uploaded CSV files).
  - `translations.js` — Multilingual UI copy (`en`, `hi`, `bn`, `ta`).
  - `OpenDataQualityTracker.jsx` — Accessible, responsive React workspace.
  - `tracker.css` — Mobile-first styles with high-contrast `:focus-visible`, `@media (prefers-reduced-motion: reduce)`, and print rules.

## Reused Shared Repository Utilities
- `canonicalStableStringify` and `sha256HexSync` from [`src/data/dataQualityPortalData.js`](../src/data/dataQualityPortalData.js)
- `minimizeForExternal`, `redactPersonalData`, and `redactSecrets` from [`src/utils/dataMinimization.js`](../src/utils/dataMinimization.js)
- `safeHttpUrl` and `sanitizePlainText` from [`src/utils/safeContent.js`](../src/utils/safeContent.js)

> **Relationship to `/dataset-quality-portal` (`#4906`):** The existing Data Quality & Lineage Portal focuses on statistical validation rules and cross-version diffs. This feature complements it as a standalone, conflict-free citizen workflow for dataset issue reporting, PII-safe sample anonymization, official feedback channel guidance (including ticket-number clarity), user-entered tracking dates, duplicate signature grouping, and editorial review queuing.

## Data Provenance & Source Separation
Every catalogue record explicitly declares:
- `jurisdiction` and `jurisdictionCode`
- `sourceUrl` (verified `https://` URL only)
- `publicationDate`, `effectiveDate`, and `lastVerifiedDate`
- `version`, `licence`, `revisionStatus` (`current` / `superseded` / `unavailable`)
- `sourceChecksum` (SHA-256 over canonical frozen metadata)
- `dataKind` (`official_reference` vs `illustrative_demo`)

Editorial explanations live in a separate frozen map (`EDITORIAL_EXPLANATIONS`), never merged into source records.

### Verified Portal References
| Dataset / Policy | Source URL | Data Kind |
| --- | --- | --- |
| GODL-India Gazette Notification | `https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf` | `official_reference` |
| OGD Platform India Policies | `https://data.gov.in/policies` | `official_reference` |
| Local Government Directory (LGD) | `https://lgdirectory.gov.in/downloadDirectory.do` | `official_reference` |
| NFSA Fair Price Shop Allocation | `https://data.gov.in/catalog/nfsa-fair-price-shop-allocation` | `official_reference` |
| CPCB Surface Water Quality | `https://cpcb.nic.in/water-quality-data/` | `official_reference` (flagged stale >180 days) |
| UDISE+ School Accessibility | `https://udiseplus.gov.in/data-releases/accessibility-2025-26` | `official_reference` |
| CPGRAMS Monthly Disposal Mirror | `https://data.gov.in/resource/cpgrams-monthly-disposal` | `illustrative_demo` (unavailable-source test) |

No government email addresses, phone numbers, response SLAs, or ticket guarantees are fabricated. Feedback channels clearly distinguish between CPGRAMS (`yes_verified` registration number per official workflow) and variable portal/publisher forms (`unconfirmed_per_portal`).

## Privacy Safeguards, Checksums & Limits
- **Read-only local inspection:** Uploaded CSV files are read via `file.text()` / `file.slice(0, MAX_UPLOAD_BYTES)` inside the browser and never modified or uploaded to any server.
- **Large-file limits:** `MAX_UPLOAD_BYTES = 5 MiB`, `MAX_HASH_BYTES = 2 MiB`, `MAX_PARSED_ROWS = 5,000`. Oversized inputs record a `bounded_prefix` SHA-256 checksum with exact `bytesHashed` and `totalBytes` rather than pretending the full file was hashed.
- **PII detection & anonymization:** Flags sensitive column headers (`beneficiary_name`, `mobile`, `aadhaar_no`, `pan`, `email`, `ifsc_code`, `address`, `account_no`, etc.) and value-level patterns (reusing `dataMinimization.js` plus IFSC, bank account, and flat/house address checks). Draft submission and downloadable anonymized CSVs are blocked until PII is cleared.
- **No unverified agency status:** User-entered `submittedDate`, `acknowledgementDate`, and `responseDate` are validated chronologically and labelled locally as non-authoritative. `derivePublicStatus` returns `official_response_published` **only** when `officialResponse.verifiedPublished === true`, a valid `https://` `sourceUrl`, `publishedDate`, and `verifiedDate` are present.

## Editorial Review Responsibilities & Maintenance
1. **Quarterly verification (180-day threshold):** Re-check live URLs, publication dates, effective dates, and licences before updating `lastVerifiedDate`. Never bulk-bump dates without inspection.
2. **Superseded datasets:** Never overwrite historical snapshots. Mark the old entry `revisionStatus: 'superseded'` with `supersededById` pointing to the new record.
3. **Editorial queue moderation:**
   - Verify neutral, factual phrasing (no accusatory allegations).
   - Confirm PII redaction is complete before moving to `approved_for_public_log`.
   - Record a reviewer note (`>= 5` chars) for `needs_redaction`, `needs_source_check`, and `rejected_duplicate`.
   - Group duplicates by `(datasetId, version, issueSignature)` before escalating.
   - Note that in this offline-first workspace, editorial decisions stay in local browser storage and do not publish externally.
4. **Multilingual copy:** Keep `en`, `hi`, `bn`, and `ta` keys synchronized in `translations.js`.

## Verification Commands
```bash
npx vitest run src/features/openDataQualityTracker src/learn/LearnRoutes.test.jsx
npx eslint src/features/openDataQualityTracker src/learn/routes/open-data-dataset-quality-tracker.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/openDataQualityTracker src/learn/routes/open-data-dataset-quality-tracker.js
npm run build
```
