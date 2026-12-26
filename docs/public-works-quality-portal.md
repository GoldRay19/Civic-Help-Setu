# Public Works Quality Test Report & Defect Rectification Disclosure Portal (#6228)

Route: `/learn/public-works-quality-portal` (registered via `src/learn/routes/public-works-quality-portal.js` without modifying shared routing files such as `src/App.jsx`).

## Files Added

- `src/learn/routes/public-works-quality-portal.js` — Lazy-loaded route entry for `LearnRoutes.jsx`.
- `src/features/publicWorksQualityPortal/catalog.js` — Authoritative top-level portal roots, departments, jurisdictions, civil engineering glossary, expected test periods, and clearly labeled **synthetic demonstration records**.
- `src/features/publicWorksQualityPortal/privacy.js` — URL scheme sanitization (`https:` / `http:` only), recursive stripping of protected procurement and personal keys, PII text redaction, and formula-safe RFC-4180 CSV escaping.
- `src/features/publicWorksQualityPortal/storage.js` — Safe, privacy-guarded `localStorage` wrapper for bookmarked contract references, preferred jurisdiction, and redacted request draft notes.
- `src/features/publicWorksQualityPortal/qualityEngine.js` — Deterministic parsing, strict ISO date validation, 90-day freshness boundary checks, absent test period detection, contractor-vs-independent difference flagging, supersession/correction log assembly, filtering, accessible chart summary builders, CSV export, and factual information request draft builder.
- `src/features/publicWorksQualityPortal/QualitySummaryCharts.jsx` — Accessible inline SVG bar charts (`role="img"`, `<title>`, `<desc>`) paired with semantic HTML data tables.
- `src/features/publicWorksQualityPortal/PublicWorksQualityPortal.jsx` — Responsive, keyboard-navigable portal workspace supporting loading, empty, error, stale-data, and unavailable-source states with recovery actions.
- `src/features/publicWorksQualityPortal/workspace.css` — Mobile-first styles aligned with repository theme tokens (`--bg-card`, `--text-primary`, `--accent-main`, `--border-main`, `--focus-ring`, dark & light modes).
- Tests:
  - `src/features/publicWorksQualityPortal/privacy.test.js`
  - `src/features/publicWorksQualityPortal/qualityEngine.test.js`
  - `src/features/publicWorksQualityPortal/PublicWorksQualityPortal.test.jsx`
  - `src/features/publicWorksQualityPortal/PublicWorksQualityPortal.ssr.test.jsx`

## Data Provenance & Disclaimer Policy

1. **Synthetic demonstration snapshot**: All project titles, contract codes, contractor codes, numeric test readings, attachment labels, and defect notice texts in `catalog.js` are synthetic examples created to demonstrate the disclosure workflow. They are **not** official government filings.
2. **Official portal root links**: Every `officialSourceUrl` points only to verified top-level official government portal roots:
   - Maharashtra PWD: `https://pwd.maharashtra.gov.in/`
   - Karnataka PWD: `https://kpwd.karnataka.gov.in/`
   - Uttar Pradesh PWD: `https://uppwd.gov.in/`
   - Government of Tamil Nadu: `https://www.tn.gov.in/`
3. **No fabricated rules, contacts, or outcomes**: The portal does not invent statutory timelines, PIO phone numbers/emails, RTI fee amounts, legal findings, or official status claims.
4. **Engineering inspection disclaimer**: Every portal screen and CSV/JSON/text export states clearly that summaries do not replace certified civil engineering inspection, structural testing, or official authority determinations.
5. **Neutrality guardrail**: Absent test periods, unreadable attachments, stale verification dates, contractor-vs-independent differences, and open defect notices are labeled strictly as factual review items — never as conclusions of fraud, corruption, malpractice, or structural unsafety.

## Protected Procurement & Privacy Controls

Before records reach the UI or any downloadable CSV/JSON export, `stripProtectedFields` in `privacy.js` removes protected procurement and personal keys (including `bidBreakdown`, `unitRates`, `financialBidAmount`, `bankGuaranteeRef`, `securityDepositDetails`, `evaluationNotes`, `committeeMembers`, `internalNegotiationLog`, `contractorTaxId`, `privatePhone`, `privateEmail`, `aadhaarNumber`, `panNumber`, `bankAccountNumber`, and `ifscCode`).

User-entered text in the factual information request builder and local draft storage passes through `redactSensitiveText` to mask email addresses, phone numbers, Aadhaar-like numbers, PAN, IFSC codes, and labeled bank account numbers.

## Editorial Review Responsibilities

Before promoting any real public disclosure feed into production:

1. **Source verification reviewer**: Confirm every record links to an active official `https:` government publication URL and record exact `publicationDate`, `effectiveDate`, and `lastVerifiedDate` (`YYYY-MM-DD`).
2. **Version control reviewer**: Never overwrite or delete a previously published quality report when a department issues a corrigendum, unit correction, or re-test. Append a new version linked via `supersedesId` and mark the prior entry `isSuperseded: true` with `supersededById`.
3. **Privacy & procurement reviewer**: Verify no personal contact information, evaluator names, bid rates, bank guarantees, or confidential tender negotiations are bundled in source JSON/JS.
4. **Plain-language & neutrality reviewer**: Ensure copy distinguishes contractor-submitted records from independent inspections and avoids causal claims about fraud or structural safety from incomplete records.

## Maintenance Expectations & Update Procedure

- **Verification cadence**: Records older than `STALE_THRESHOLD_DAYS` (`90` days relative to `referenceDate`) are automatically flagged as **Stale**. Reviewers should re-check official portal roots and update `lastVerifiedDate` only after actually verifying the source.
- **Boundary rule**: `ageDays <= 90` is treated as current; `ageDays > 90` is treated as stale.
- **Handling unavailable feeds**: Set `sourceAvailability: 'unavailable'` rather than deleting the project record so users see the unavailable-source banner and recovery guidance.
- **Updating glossary terms**: Edit `GLOSSARY_TERMS` in `catalog.js` and always include `symbolOrUnit`, `plainMeaning`, and `doesNotAutomaticallyProve`.

## Verification Commands

```bash
npx vitest run src/features/publicWorksQualityPortal src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicWorksQualityPortal src/learn/routes/public-works-quality-portal.js
npm run lint:security
npm run build
```
