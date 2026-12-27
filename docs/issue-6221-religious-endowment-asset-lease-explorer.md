# Religious Endowment Asset Lease Notice & Beneficiary Service Information Explorer

Issue: `#6221`  
Route: `/learn/religious-endowment-asset-lease-explorer` (auto-discovered via `src/learn/routes/religious-endowment-asset-lease-explorer.js`)  
Feature directory: `src/features/religiousEndowmentExplorer/`

## Purpose & Safeguards

This explorer indexes publicly disclosed endowment asset lease notices and separately documented public beneficiary services across multiple administering authorities.

Key safeguards enforced in code and UI:
- **Strict domain separation:** `assetManagement` (lease mode, tenure, EMD, reserve rent, tender rules, timelines) and `beneficiaryService` (documented public facilities) are structurally isolated and validated by `validateEndowmentRecord`.
- **Source-linked rules only:** Every rule in `assetManagement.rules[]` must cite an order/notice reference and a verified HTTPS `.gov.in` or `.nic.in` URL (`validateRuleCitation`, `isOfficialSourceUrl`).
- **No invented facts or contact details:** Undisclosed amounts display `"Not disclosed in source"`, undocumented facilities display explicit gap notices, and office phone numbers/emails are never fabricated.
- **Privacy & sensitive site-security protection:** `privacy.js` blocks/redacts personal beneficiary data (Aadhaar, PAN, phone, email, IFSC, bank account numbers) and sensitive site-security details (CCTV layouts/blind spots, alarm codes, key custody, guard rosters, treasury transfer routes). CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Explicit temporal & status metadata:** Every record exposes `jurisdiction`, `officialSourceUrl`, `publicationDate`, `effectiveDate`, and `lastVerifiedDate`, plus freshness badges (`current` ≤ 90 days, `aging` 91–180 days, `stale` > 180 days).
- **Accessible & resilient UI:** Semantic headings, ARIA tablist keyboard navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), screen-reader `aria-live` announcements, mobile table-to-card fallbacks, 44px touch targets, reduced-motion compliance, Low-Bandwidth Text Mode, and explicit loading, empty, error, stale-data, and unavailable-source states with recovery guidance.

> **Illustrative Reference Data Notice:** Portal links use verified official HTTPS `.gov.in` / `.nic.in` domains (`charity.maharashtra.gov.in`, `hrce.tn.gov.in`, `itms.kar.nic.in`, `wamsi.nic.in`, `tms.ap.gov.in`). Sample notice numbers, rent figures, timelines, and version diffs are clearly labeled illustrative reference records.

## Architecture & Module Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/religious-endowment-asset-lease-explorer.js` | Zero-conflict auto-discovered Learn route (no edits to `App.jsx`) |
| `src/features/religiousEndowmentExplorer/schemas.js` | Domain enums, official URL validator, ISO date boundary helpers, freshness evaluator, rule-citation validator, structural separation validator, and attachment checker |
| `src/features/religiousEndowmentExplorer/privacy.js` | PII & site-security scanner/redactor, public-record safety validator, CSV formula neutralization, and `< 4 KB` local query/objection memo builder |
| `src/features/religiousEndowmentExplorer/dataset.js` | Illustrative multi-authority records (Maharashtra, Tamil Nadu, Karnataka, Uttar Pradesh, Andhra Pradesh) plus multilingual glossary terms |
| `src/features/religiousEndowmentExplorer/explorerEngine.js` | Multi-facet filtering, sorting, version diffing, documented-facility gate, editorial review queue builder, provenance log flattening, and glossary search |
| `src/features/religiousEndowmentExplorer/i18n.js` | Accessible UI strings and language metadata for English (`en`), Hindi (`hi`), Marathi (`mr`), and Tamil (`ta`) |
| `src/features/religiousEndowmentExplorer/storage.js` | SSR-safe `localStorage` persistence for redacted local drafts and local editorial triage checks |
| `src/features/religiousEndowmentExplorer/ReligiousEndowmentExplorer.jsx` | Responsive, keyboard-navigable tabbed explorer workspace |
| `src/features/religiousEndowmentExplorer/explorer.css` | Mobile-first stylesheet reusing repository theme variables |

## Data Provenance & Editorial Review Responsibilities

Every extracted field carries an entry in `provenanceLog[]` containing:
- `fieldPath` — JSON path of the extracted value (e.g. `assetManagement.bidDeadlineDate`).
- `sourceRef` — Official notice, corrigendum, addendum, or circular reference.
- `sourceUrl` — Verified HTTPS `.gov.in` or `.nic.in` portal URL.
- `extractionMethod` — One of `manual_transcription`, `structured_portal_parse`, `pdf_ocr_verified`, or `editorial_summary`.
- `extractedAt` & `lastVerifiedDate` — ISO dates (`YYYY-MM-DD`).
- `verifiedByRole` & `confidenceNote` — Reviewing desk role and caveats (e.g. conflicts or missing annexures).

### Editorial Roles
1. **Civic Data Editor:** Verifies notice metadata, rule citations, order references, attachments, and effective-date changes against official `.gov.in` / `.nic.in` sources before marking a record `current`.
2. **Regional Language Reviewers (`en`, `hi`, `mr`, `ta`):** Review translated plain-language summaries and update `humanReviewStatus` from `machine_draft_pending_review` to `human_reviewed` with `reviewerRole` and `reviewedAt`.
3. **Privacy & Security Reviewer:** Runs `assertPublicRecordSafe` on all new/updated records to confirm zero private beneficiary PII and zero sensitive site-security details enter public datasets.

### Items Automatically Flagged in the Editorial Review Queue
- Missing, broken, pending-upload, or non-official source attachments.
- Conflicting official statements (e.g., mismatched deadlines between portal summary and attached notice).
- Records older than 90 days (`aging`) or 180 days (`stale`).
- Multilingual summaries not yet marked `human_reviewed`.

## Maintenance & Source Update Procedure

1. **Fetch & verify:** Check the administering authority's official `.gov.in` / `.nic.in` portal for new corrigenda, addenda, withdrawal orders, or updated beneficiary disclosures.
2. **Update record versions (never overwrite history):** Append a new entry to `versions[]` with the revised `fields`, `orderReference`, `publicationDate`, and `effectiveDate`, then update `currentVersion`, `tenderStatus`, and `lastVerifiedDate`.
3. **Preserve conflicts & gaps visibly:** If two official documents disagree, record the discrepancy in `conflicts[]` instead of silently picking one. If an attachment link is missing or broken, mark its status `missing` or `broken` rather than deleting the reference.
4. **Update provenance & review status:** Add corresponding entries to `provenanceLog[]`, and flip affected multilingual summaries to `needs_recheck` until reviewed by a language reviewer.
5. **Validate locally before opening a PR:**
   ```bash
   npx vitest run src/features/religiousEndowmentExplorer src/learn/LearnRoutes.test.jsx
   npx eslint src/features/religiousEndowmentExplorer src/learn/routes/religious-endowment-asset-lease-explorer.js
   npm run lint:security
   npm run build
   ```
   Confirm `validateEndowmentRecord(r).valid === true` and `assertPublicRecordSafe(r).safe === true` for every record (enforced automatically by the unit test suite).
