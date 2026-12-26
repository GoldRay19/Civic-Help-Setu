# Inland Port Customs Facilitation Service Directory and Notice Tracker (#6227)

## Overview

The **Inland Port Customs Facilitation Service Directory and Notice Tracker** provides small traders with a public, plain-language guide to official Indian inland port facilitation channels (ICDs, CFSs, Turant Suvidha Kendras, and central portals), customs notice tracking (amendments, staged effective dates, superseded items, broken links, and unavailable sources), multilingual terminology explanations, printable checklists, and a non-confidential enquiry preparation template.

Routes:
- `/inland-port-customs-directory`
- `/inland-port-customs`
- `/customs-facilitation-directory`

## Data Provenance & Integrity Rules

All structured records live in [`src/data/inlandPortCustomsData.js`](../src/data/inlandPortCustomsData.js) under schema version `inland-port-customs/v1`.

1. **Authoritative sources only:** Portal references are limited to verified official `.gov.in` domains:
   - CBIC Official Portal (`https://www.cbic.gov.in/`)
   - ICEGATE (`https://www.icegate.gov.in/`)
   - Indian Customs Compliance Information Portal (`https://foservices.icegate.gov.in/cip/`)
   - DGFT (`https://www.dgft.gov.in/`)
   - Jawaharlal Nehru Custom House / JNCH (`https://www.jawaharcustoms.gov.in/`)
   - Gujarat / Ahmedabad Customs Zone (`https://gujaratcustoms.gov.in/`)
   - Bengaluru Customs Zone (`https://bangalorecustoms.gov.in/`)
   - Delhi Customs Preventive Zone (`https://customspreventivedelhizone.gov.in/`)
2. **Zero invented details:** Counter operating hours, phone numbers, and local email addresses that were not live-verified at curation time are intentionally stored as `null`, accompanied by explicit guidance directing traders to confirm current details at the issuing Commissionerate portal.
3. **Illustrative tracker entries are explicitly flagged:** Notices demonstrating staged effective dates, superseded status, broken circular links, or unavailable feeds carry `isIllustrativeTrackerEntry: true` and are visibly badged in the UI so they are never mistaken for active legal rules.
4. **Strict authority separation:** Private clearing agents (Customs Brokers / C&F agents) are **never** listed, ranked, or endorsed inside the official authority directory. A dedicated boundary panel explains the distinction and links only to official verification portals.
5. **Privacy & commercial confidentiality:** No shipment identifiers (Bill of Entry, Shipping Bill, ISO container ID, Bill of Lading / AWB, GSTIN, IEC, invoice/LC numbers), personal IDs (PAN, Aadhaar, phone, email, bank accounts), or credentials (OTP/password/DSC PIN) are collected or transmitted. The service layer reuses `containsSensitivePII` and `redactSensitiveText` from `src/services/civicService3601Module.js` and adds trade-specific detection and redaction patterns.

## Editorial Review Responsibilities

- **Editorial owner:** Civic Help Setu Trade & Public Services Maintainers
- **Review cadence:** Every **90 days** (`INLAND_PORT_SOURCE_REVIEW_DAYS`), with a warning state starting at **60 days** (`INLAND_PORT_STALE_WARNING_DAYS`).
- **Required fields per record:** `schemaVersion`, `id`, `jurisdictionId`, `jurisdiction`, `issuingAuthority`, `officialSourceUrl` (HTTPS), `publicationDate` (`YYYY-MM-DD` or `null`), `effectiveDate` (`YYYY-MM-DD` or `null`), `lastVerifiedAt` (`YYYY-MM-DD`), `reviewStatus`, and dated `amendmentHistory` / `changeHistory`.

## Maintenance Procedure (Updating Sources & Notices)

1. Open the official issuing portal directly and verify the current URL, publication date, effective date, amendment date, and whether any earlier notice was superseded.
2. Update the record in `src/data/inlandPortCustomsData.js`:
   - Increment `version` and append an entry to `changeHistory` / `amendmentHistory`.
   - Set `lastVerifiedAt` to the exact verification date (`YYYY-MM-DD`).
   - If a notice was replaced, set `supersededBy` to the replacement notice ID and `lifecycleStatus: 'superseded'` rather than deleting it.
   - If a deep circular PDF link stops resolving, set `linkStatus: 'broken'` and ensure `fallbackArchiveUrl` points to the verified root portal archive.
   - If a feed cannot be checked, set `linkStatus: 'unavailable'` so users see recovery instructions instead of silent failure.
3. For staged effective dates, add entries to `stagedEffectiveDates` with `stageId`, `label`, `effectiveDate` (`YYYY-MM-DD`), and `scope`.
4. Run validation and test suites:
   ```bash
   npx vitest run src/services/inlandPortCustomsService.test.js src/pages/InlandPortCustomsDirectoryPage.test.jsx tests/inland-port-customs-integration.test.jsx
   npx vitest run src/utils/diagnostics.test.js src/utils/translationCoverage.test.js src/components/RouteMetadata.test.js
   ```
5. Confirm `npm run build` succeeds and review accessibility/print layout before opening a PR.

## Non-Advice Disclaimer

This guide summarizes publicly accessible processes and trade terminology for civic discovery and preparation. It does **not** provide legal advice, tariff-classification opinions, valuation determinations, tax rulings, or official clearance status.
