# RERA Project Quarterly Disclosure Completeness & Buyer Query Workbench (#6129)

## Overview

`/learn/rera-quarterly-disclosure-workbench` is a distinct, independent civic-information companion to the existing RERA dispute workspace (`/rera-dispute-workspace`).

- **Existing workspace (`src/pages/ReraDisputeWorkspace.jsx`)**: Delayed possession interest (Sec. 18), structural defect liability (Sec. 14(3)), escrow 70% audit (Sec. 4(2)(l)(D)), Form M/N petition drafting, Sec. 40 execution, and REAT appeal memos.
- **New workbench (`src/features/reraQuarterlyDisclosure/`)**:
  - Locating official quarterly project disclosures (Section 11(1)) across **strictly separated** `national`, `state`, `district`, `municipal`, and `agency` rule layers.
  - Comparing two reporting periods to surface progress stalls/regressions, completion date extensions, cost changes, booked-unit reversals, and newly missing certificates.
  - Validating new disclosure entries with official HTTPS domain checks, date checks, numeric bounds, and duplicate/amendment detection.
  - Guided buyer query journey with plain-language steps, required-vs-optional evidence checklist, progress indicator, draft recovery, PII redaction, and printable summary.
  - Role-gated reviewer notes, verification status flags (`verified`, `unverified`, `stale`, `unavailable`, `conflicting`, `incomplete`, `superseded`), and a tamper-evident SHA-256 hash-chained audit history.

## Module Structure

| File | Responsibility |
| --- | --- |
| `src/features/reraQuarterlyDisclosure/catalog.js` | Jurisdiction-separated rule layers, required/optional quarterly artifacts, plain-language glossary, multilingual-ready UI labels (`en` + `hi` preview), and **strictly synthetic** demo fixtures. |
| `src/features/reraQuarterlyDisclosure/privacy.js` | PII/credential scanner, deterministic redaction, project registration masking, official HTTPS portal URL verification (`.gov.in`, `.nic.in`, `up-rera.in`), and log sanitizer. |
| `src/features/reraQuarterlyDisclosure/disclosureEngine.js` | Schema validation, 90-day freshness/expiry checks, completeness scoring, duplicate detection, quarter-over-quarter diffing, amendment history, role-gated reviewer actions, SHA-256 audit chain (reusing `privacyIntegrityService.js`), and printable summary builder. |
| `src/features/reraQuarterlyDisclosure/storage.js` | Device-only offline persistence under `civicbridge_rera_quarterly_disclosures_v1` with in-memory fallback and automatic PII scrubbing. |
| `src/features/reraQuarterlyDisclosure/workbench.css` | Responsive, high-contrast, `:focus-visible`, reduced-motion, and `@media print` styles. |
| `src/features/reraQuarterlyDisclosure/ReraQuarterlyDisclosureWorkbench.jsx` | Accessible feature UI reusing `StandardPageHeader` and `AsyncStateContainer`. |
| `src/learn/routes/rera-quarterly-disclosure-workbench.js` | Auto-discovered route file loaded by `src/learn/LearnRoutes.jsx` (avoids editing `App.jsx`). |

## Discoverability & Minimal Integration Edits

- `src/pages/ReraDisputeWorkspace.jsx`: Adds a companion link card using `useInRouterContext()` so existing router-less tests keep passing.
- `src/services/privacyConsentService.js`: Registers `civicbridge_rera_quarterly_disclosures_v1` in `USER_DATA_STORES` (drafts category) for Clear My Data and privacy export.
- `src/services/cloudRecords.js`: Marks `civicbridge_rera_quarterly_disclosures_v1` as device-only (no cloud sync).

## Dependencies & Sources

- **No new npm packages added.** Reuses `lucide-react`, `react-router-dom`, `StandardPageHeader`, `AsyncStateContainer`, and `src/services/privacyIntegrityService.js`.
- Official portals referenced:
  - India Code: `https://www.indiacode.nic.in/`
  - MahaRERA: `https://maharera.mahaonline.gov.in/`
  - K-RERA: `https://rera.karnataka.gov.in/`
  - UP RERA: `https://www.up-rera.in/`
  - Delhi RERA: `https://rera.delhi.gov.in/`
  - Supporting land/municipal portals: `https://bhulekh.mahabhumi.gov.in/`, `https://landrecords.karnataka.gov.in/`, `https://upbhulekh.gov.in/`, `https://aaplesarkar.mahaonline.gov.in/`, `https://services.india.gov.in/`

## Maintenance & Adding a New State Jurisdiction

1. Add a new entry under `JURISDICTION_RULES` in `catalog.js` with all five separated layers (`national`, `state`, `district`, `municipal`, `agency`), dated `publicationDate`, `effectiveDate`, and `lastVerifiedAt`.
2. Confirm every `sourceUrl` uses HTTPS on `.gov.in`, `.nic.in`, or an explicitly reviewed official state RERA host in `privacy.js`.
3. Re-verify portal rules every 90 days; older records are automatically flagged as `stale`.
4. Keep all sample fixtures synthetic — never commit real personal names, emails, phones, identity numbers, bank credentials, or private documents.

## Verification Commands

```bash
npx vitest run src/features/reraQuarterlyDisclosure src/pages/ReraDisputeWorkspace.test.jsx src/services/clearMyDataService.test.js src/services/cloudRecords.test.js
npx eslint src/features/reraQuarterlyDisclosure src/learn/routes/rera-quarterly-disclosure-workbench.js src/pages/ReraDisputeWorkspace.jsx src/services/privacyConsentService.js src/services/cloudRecords.js
npm run lint:security
npm run build
```
