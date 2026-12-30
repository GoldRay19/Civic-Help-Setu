# Suspected Gas Leak Public Reporting & Emergency Authority Navigator (`#8034`)

## Scope & Non-Goals

This standalone, jurisdiction-aware public workflow is auto-discovered via `src/learn/LearnRoutes.jsx`:

- **Route:** `/learn/suspected-gas-leak-reporting-navigator`
- **Route definition:** [`src/learn/routes/suspected-gas-leak-reporting-navigator.js`](../src/learn/routes/suspected-gas-leak-reporting-navigator.js)

It is strictly an **independent informational navigator**. It is **not** a government agency, statutory regulator, gas utility, or emergency dispatch service.

**Explicit safety boundary:** This workflow does **not** include technical repair, appliance inspection, valve/regulator servicing, pipe sealing, hose replacement, or leak-testing instructions. All equipment checks and repairs must be left to emergency responders or authorized utility personnel.

Zero pre-existing files were modified; integration uses the existing `src/learn/routes/*.js` auto-discovery mechanism and reuses `StandardPageHeader`, `SourceCard`, `LanguageContext`, `src/utils/dataMinimization.js`, `src/utils/safeContent.js`, and theme tokens from `src/index.css`.

## Files Added

- `src/learn/routes/suspected-gas-leak-reporting-navigator.js`
- `src/features/suspectedGasLeakReportingNavigator/schema.js`
- `src/features/suspectedGasLeakReportingNavigator/privacy.js`
- `src/features/suspectedGasLeakReportingNavigator/catalog.js`
- `src/features/suspectedGasLeakReportingNavigator/translations.js`
- `src/features/suspectedGasLeakReportingNavigator/storage.js`
- `src/features/suspectedGasLeakReportingNavigator/navigatorEngine.js`
- `src/features/suspectedGasLeakReportingNavigator/Panels.jsx`
- `src/features/suspectedGasLeakReportingNavigator/SuspectedGasLeakReportingNavigator.jsx`
- `src/features/suspectedGasLeakReportingNavigator/workspace.css`
- `src/features/suspectedGasLeakReportingNavigator/navigatorEngine.test.js`
- `src/features/suspectedGasLeakReportingNavigator/SuspectedGasLeakReportingNavigator.test.jsx`
- `src/features/suspectedGasLeakReportingNavigator/SuspectedGasLeakReportingNavigator.ssr.test.jsx`
- `docs/issue-8034-suspected-gas-leak-reporting-navigator.md`

## Source Ownership & Catalog Coverage

Catalog entries are maintained by Civic Help Setu contributors using official government, statutory regulator, and authorized City Gas Distribution (CGD) portals. Every active URL is strictly credential-free HTTPS and checked against `ALLOWED_OFFICIAL_HOSTS` in `privacy.js`.

- **National emergency dispatch:** ERSS `112` (`https://112.gov.in/`, MHA) — unified emergency line across India.
- **LPG cylinder emergency helpline:** `1906` (`https://www.pmuy.gov.in/` and `https://iocl.com/`) — Indane, HP Gas, and Bharat Gas cylinders only (not a substitute for piped PNG/CGD desks or `112`).
- **Authorized CGD regulator directory:** PNGRB (`https://www.pngrb.gov.in/`) — Geographical Area (GA)-wise emergency/customer-care directory plus T4S and ERDMP safety frameworks.
- **Representative CGD utilities (with honest uncertainty notes):**
  - `delhi_ncr_igl` — IGL (`https://www.iglonline.net/`, `155216`; marked `partial` because multiple toll-free lines appear across pages).
  - `mumbai_mmr_mgl` — MGL (`https://www.mahanagargas.com/`, `1800-266-9944` cross-referenced with PNGRB; marked `partial` because third-party listings conflict).
  - `pune_pimpri_mngl` — MNGL (`https://www.mngl.in/`, `9011 676767` / `1800 266 2696`; `verified`).
  - `gujarat_ggl` — Gujarat Gas (`https://www.gujaratgas.com/`, regional split `1800-123-6000` vs `1800-103-5001`; `partial`).
  - `multi_state_atgl` — Adani Total Gas (`https://www.adanitotalgas.in/`; marked `ambiguous` — no single pan-India emergency number asserted).
- **Safety & post-incident context:** CBuD (`https://cbud.gov.in/`), NDMA (`https://www.ndma.gov.in/`), DG Fire Services (`https://dgfscdhg.gov.in/`), PESO Gas Cylinders Rules 2016 (`https://peso.gov.in/`).
- **Non-emergency billing & escalation (strictly separated):** National Consumer Helpline `1915` (`https://consumerhelpline.gov.in/`) and CPGRAMS (`https://pgportal.gov.in/`).
- **Transparency records:**
  - `src-outdated-ggl-thirdparty` — flags third-party misattribution of `1800-233-3000` for Gujarat Gas (`isDialable: false`, never rendered as a `tel:` link).
  - `src-stale-regional-snapshot` — dated `2025-11-15` to demonstrate stale/outdated freshness detection.
  - `src-unavailable-local-control` — `sourceUrl: null` to honestly communicate that district-level fire/municipal gas control-room numbers are not centrally indexed.

## Freshness Thresholds & Update Process

Thresholds (`FRESHNESS_THRESHOLDS_DAYS` in `schema.js`):

| Source category | Aging after | Stale after | Outdated after |
|---|---:|---:|---:|
| `local_notice` | 30 days | 60 days | 120 days |
| `cgd_utility` | 45 days | 90 days | 180 days |
| `emergency_helpline` | 60 days | 120 days | 240 days |
| `regulator_directory` | 60 days | 120 days | 240 days |
| `billing_grievance` | 60 days | 120 days | 240 days |
| `safety_guideline` | 90 days | 180 days | 365 days |

### Maintainer Update Procedure

1. Open the target official HTTPS URL directly and confirm the contact number, Geographical Area scope, and hours/availability notice.
2. Update `lastVerifiedDate` (`YYYY-MM-DD`) and `CATALOG_VERSION` in `schema.js` / `catalog.js`.
3. Record conflicts, regional splits, or missing coverage in `conflictOrGapNote` and set `verificationStatus` honestly (`verified`, `partial`, `ambiguous`, `stale`, `outdated`, `unavailable`, or `billing_only`).
4. Keep `isDialable: false` on any outdated, misattributed, ambiguous directory, or unavailable entry so it can never render as a clickable `tel:` link.
5. Add new hosts to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying official domain ownership.
6. Run the verification commands below before opening a PR.

## Privacy & Data Minimization

- **Zero server transmission:** All lookup, redaction, offline card generation, CSV export, and correction-draft generation run strictly in the browser.
- **Memory-only default:** `consentToStoreLocally` defaults to `false`. Enabling opt-in saves only allowlisted non-sensitive fields (`schemaVersion`, `consentToStoreLocally`, `lookupInput.{gasType,situation,jurisdictionId,includeOutdated}`, `checkedFollowupIds`, `language`) under `chs_suspected_gas_leak_nav_v1`. Free-text search queries, addresses, names, and reference IDs are never saved.
- **Redaction & masking:** `privacy.js` reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` to strip personal numbers, emails, Aadhaar/VID, consumer/BP/CA/meter/docket IDs, UPI handles, IFSC codes, labeled names/addresses, and HTML tags while preserving trusted public emergency helplines. Complaint references in the Follow-Up tab are masked to the last 4 alphanumeric characters (`****8421`).
- **Offline/CSV export safety:** The printable emergency card includes zero personal data; public CSV exports enforce `toPublicSourceExportRow()` and CWE-1236 formula neutralization (`escapeCsvCell()`).

## Limitations

- Cannot dispatch fire, police, medical, or utility crews or report live helpline wait times/availability.
- Does not cover every Indian CGD Geographical Area or municipal district fire-station number directly; users outside listed areas are directed to `112`, `1906` (for LPG), and the PNGRB directory.
- Hindi UI translations cover interface labels and short safety prompts only; external official portals and formal source titles remain in English to avoid unreviewed mistranslation.
- No timelines, SLA guarantees, or compensation amounts are stated or invented.

## Verification Commands

```bash
npx vitest run src/features/suspectedGasLeakReportingNavigator/ src/learn/LearnRoutes.test.jsx
npx eslint src/features/suspectedGasLeakReportingNavigator src/learn/routes/suspected-gas-leak-reporting-navigator.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/suspectedGasLeakReportingNavigator src/learn/routes/suspected-gas-leak-reporting-navigator.js
npm run build
```
