# Crematorium and Cemetery Environmental Compliance Notice Directory

Issue: `#6222`  
Route: `/learn/crematorium-cemetery-environmental-compliance-directory`

## Purpose & Distinct Scope

Provides a public directory of published environmental compliance notices, permissions, revisions, inspection publication records, and authority enquiry routes for cremation and cemetery services — explicitly separated from routine facility discovery (`/crematorium-directory`) and complementing the central reference hub (`/crematorium-environmental-compliance`).

## Zero-Conflict Architecture

Registered automatically via `src/learn/routes/crematorium-cemetery-environmental-compliance-directory.js` through `src/learn/LearnRoutes.jsx`. No shared files (`src/App.jsx`, `src/components/Navbar.jsx`, `src/data/services.js`, `src/data/crematoriumEnvironmentalComplianceData.js`) were modified.

Module layout under `src/features/crematoriumComplianceDirectory/`:
- `schemas.js` — Schema version (`1.0.0`), enums, strict ISO calendar date validation, publication date validation, safe HTTPS URL & domain classification, record normalization, and facility/notice validation.
- `privacy.js` — PII detection/redaction (phone, email, Aadhaar, PAN, vehicle plate), deceased-person and family-detail detection (`detectPersonalOrBereavementData`), accusatory-language guard (`detectAccusatoryLanguage`), recursive prohibited-key stripping (`stripProhibitedKeys`), and CWE-1236 formula-safe CSV escaping (`escapeCsvCell`).
- `i18n.js` — Accessible multilingual UI copy and plain-language glossary summaries (`en`, `hi`, `bn`, `ta`) with English fallback. Official notice wording remains verbatim in its original language.
- `catalog.js` — Reuses verified central references directly from `src/data/crematoriumEnvironmentalComplianceData.js` (`cpcb.gov.in`, `cpcb.nic.in`, `moef.gov.in`), plus explicitly labelled `illustrative_demo` facility fixtures covering multiple facilities under one local authority, amended/superseded permissions, broken/expired/unavailable links, stale verification, and published vs unpublished inspection dates.
- `complianceEngine.js` — Faceted filtering, authority grouping, link-health and freshness evaluation (180-day default review threshold), strict inspection-date gating, chronological revision timelines with before/after condition diffs, neutral enquiry routing, local missing-document draft validation/creation, and redacted CSV/Markdown/JSON exporters.
- `storage.js` — SSR-safe `localStorage` wrapper (`civic_setu_crematorium_compliance_dir_v1`) restricted strictly to `layer: 'local_draft'` unsubmitted missing-document reports.
- `CrematoriumComplianceDirectory.jsx` & `directory.css` — Responsive (320px+), keyboard-navigable (`role="tablist"` with Arrow/Home/End keys), screen-reader-labelled, print-ready (`@media print`) React workspace with explicit loading, empty, error+retry, stale-data, and unavailable-source states.

## Data Provenance & Truthfulness Rules

1. **Verified central references (`layer: 'official_reference'`):**
   - Imported directly from `CREMATORIUM_ENVIRONMENTAL_SOURCES`. Only HTTPS links verified against `.gov.in` / `.nic.in` sources are listed.
   - None of these central links implies facility-specific compliance status.
2. **Illustrative facility fixtures (`layer: 'illustrative_demo'`):**
   - Clearly labelled as illustrative demo records using reserved placeholder URLs (`https://example.gov.in/...`).
   - Do NOT invent real-world government rules, helpline numbers, email addresses, availability, legal outcomes, or official status.
   - Replace an illustrative fixture with a real record only after verifying the primary dated authority publication, issuing authority, jurisdiction, publication date, effective date, and `lastVerifiedDate`.
3. **Inspection dates:**
   - Displayed ONLY when both a valid ISO date (`YYYY-MM-DD`) and a non-empty authorized publishing body (`publishedBy`) are recorded. Otherwise the UI states: *"No inspection date published by an authorized body."*
4. **Statutory vs routine separation:**
   - Environmental permissions, emissions/wastewater/waste/maintenance notices, and revision histories are isolated from routine facility service information (hours, modes, general discovery link).

## Editorial Review Responsibilities & Maintenance Cadence

- **Before publishing any facility record:**
  1. Confirm the original HTTPS document URL resolves and matches the stated facility, jurisdiction, local authority, and operating body.
  2. Record `publicationDate`, `effectiveDate`, `expiryDate` (if stated), and `lastVerifiedDate` exactly as published. Never invent missing dates.
  3. Run `validateFacilityRecord()` and `stripProhibitedKeys()` to confirm schema validity and zero personal or bereavement fields.
- **Amending or superseding conditions:**
  1. Never delete or overwrite a previous permission or notice.
  2. Append a new notice with `eventType: 'amended_condition'`, `supersedesNoticeId`, and `previousConditionText`; update the earlier notice's `supersededByNoticeId` so the revision timeline and diff stay traceable.
- **Link health & freshness review:**
  - Records whose `lastVerifiedDate` exceeds 180 days are automatically flagged `stale` (review reminder, not a legal ruling).
  - Mark unreachable portals `unavailable`, HTTP 404/invalid URLs `broken`, and elapsed validity links `expired` — never silently drop them from public view.
- **Privacy & neutrality:**
  - Missing-document reports remain strictly `local_draft` (never transmitted or merged into official records).
  - Review any contributed copy to remove deceased-person identifiers, family details, contact info, or accusatory legal claims.

## Verification

```bash
npx vitest run src/features/crematoriumComplianceDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/crematoriumComplianceDirectory src/learn/routes/crematorium-cemetery-environmental-compliance-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/crematoriumComplianceDirectory src/learn/routes/crematorium-cemetery-environmental-compliance-directory.js
npm run build
```

## Manual QA Checklist

1. Open `/learn/crematorium-cemetery-environmental-compliance-directory` on narrow mobile (320–390px) and desktop viewports; verify no horizontal overflow.
2. Navigate tabs using `Tab`, `ArrowLeft`, `ArrowRight`, `Home`, and `End`; verify visible focus outlines.
3. Verify multiple facilities appear grouped under `Sample Metro Municipal Corporation (Illustrative)` (3 facilities).
4. Verify broken, expired, unavailable, and stale badges appear visibly with plain-language recovery guidance.
5. Verify inspection dates appear only for the record with an authorized publisher; all others state no inspection date is published.
6. Switch language between English, Hindi, Bengali, and Tamil and inspect the Technical Glossary tab.
7. Enter phone/email/death-certificate text and an accusatory term (e.g. `illegal`) in the Missing Document Report tab; confirm live warnings appear and saved draft redacts PII.
8. Print preview the page and confirm navigation/filters hide cleanly while URLs, dates, statuses, and disclaimers remain legible.
