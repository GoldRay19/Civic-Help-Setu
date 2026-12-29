# Public Crematorium and Burial Ground Service Standards and Fee Disclosure Explorer (`#6438`)

- **Issue:** `#6438` — `[NSOC26][level3][feature] Public Crematorium and Burial Ground Service Standards and Fee Disclosure Explorer`
- **Route:** `/learn/public-crematorium-service-standards-fee-explorer` (auto-discovered via [`src/learn/routes/public-crematorium-service-standards-fee-explorer.js`](../src/learn/routes/public-crematorium-service-standards-fee-explorer.js); zero edits to `src/App.jsx` or other shared hot files)
- **Feature Module:** [`src/features/publicCrematoriumFeeExplorer/`](../src/features/publicCrematoriumFeeExplorer/)
- **Schema Version:** `2026.1`

## Scope & Guarantees

This explorer provides citizens with a responsive, accessible directory and workflow for:
- Browsing municipal and authorized cremation and burial facilities with published service hours, approved fee disclosure status, accessibility indicators, grievance contacts, and dated official sources.
- Identifying the owning authority, department wing, escalation portals, and required steps/documents across **Municipal Corporation (ULB)**, **Municipality / Nagar Parishad**, **Gram Panchayat**, **Cantonment Board**, **Waqf / Registered Trust / Community Committee**, and **PPP / Contracted Operator** jurisdictions — plus arbitrary custom State/District lookup without hard-coding one locality.
- Preparing a privacy-scrubbed, unsent structured checklist for reporting **missing facilities**, **unofficial charges** (with informational fee variance comparison), and **maintenance/accessibility failures**.
- Inspecting source freshness health (`[VERIFIED PORTAL]`, `[STALE]` when >180 days old, `[CONFLICT]`, `[UNAVAILABLE]`, `[INCOMPLETE]`, and `[DEMO SAMPLE]`).

**Explicit non-submission & accuracy boundaries:**
- Civic Help Setu is an **independent informational platform** with no government affiliation.
- **No live furnace/slot feed:** every record enforces `liveStatusAvailable: false`.
- **No external submission or legal eligibility verification:** every record and generated draft enforces `submitsExternally: false` and `isLegalDetermination: false`.
- **Zero fabricated real-world fees, hours, phone numbers, or emails:** official portal profiles link strictly to verified HTTPS `.gov.in` / `.nic.in` portals documented in this repository. Synthetic demo records (`dataKind: 'illustrative_sample'`, `isSyntheticExample: true`) are visibly labeled `[DEMO SAMPLE]`, contain zero real personal information, and can be hidden via the directory filter toggle.

## Module Layout

| File | Responsibility |
| --- | --- |
| `catalog.js` | Official `.gov.in`/`.nic.in` sources, authority/department/service/accessibility definitions, portal profiles, synthetic `[DEMO SAMPLE]` records, reporting checklist templates, 5-step guide, and plain-language glossary. |
| `schemas.js` | Real Gregorian ISO date validation, HTTPS `.gov.in`/`.nic.in` allowlist check, source/fee/facility validators, disallowed upload key rejection, and report checklist validation. |
| `privacy.js` | Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; adds domain-specific reference/UPI/IFSC/account/OTP/labeled-name redaction, upload-key stripping, URL query stripping, masked local reference markers, and CSV formula-injection neutralization. |
| `engine.js` | Deterministic freshness promotion (>180 days → `[STALE]`), source health audits, dynamic multi-facet filtering, informational fee variance checks, jurisdiction-aware routing, unsent draft generation, and TXT/CSV/JSON exports. |
| `storage.js` | Consent-gated `localStorage` persistence (`chs_public_crematorium_fee_explorer_v1`), zero writes before opt-in, pre-save redaction, corrupt JSON recovery, purge/delete, and in-memory fallback. |
| `ExplorerPanels.jsx` | Accessible UI panels (`StatusBadge`, `SourceProvenanceBlock`, `FacilityCard`, `AuthorityStepsPanel`, `ReportChecklistPanel`, `SourcesHealthPanel`, `GlossaryPanel`). |
| `PublicCrematoriumFeeExplorer.jsx` | Main tabbed workflow reusing `StandardPageHeader` and `AsyncStatePanel`, with skip link, keyboard tab navigation, filter empty state, error retry fallback, and print/export controls. |
| `explorer.css` | Mobile-first responsive CSS, non-color-only badges, `:focus-visible`, `>=44px` touch targets, `prefers-reduced-motion`, and `@media print`. |

## Sample Data & Privacy Policy

- Neither `OFFICIAL_SOURCES` nor `FACILITY_CATALOG` contains real personal names, private addresses, phone numbers, email addresses, or government ID numbers (verified automatically in `privacy.test.js`).
- File/photo uploads are intentionally disabled; disallowed attachment keys (`file`, `photo`, `deathCertificate`, `aadhaarFile`, `dataUrl`, etc.) are rejected/stripped.
- Browser persistence stays disabled until the user explicitly grants consent. Unchecking consent immediately deletes persisted drafts.

## Source Maintenance

1. Add or update sources in `OFFICIAL_SOURCES` using HTTPS `.gov.in` or `.nic.in` URLs only.
2. Update `lastVerifiedDate` individually only after re-verifying that source; never bulk-bump verification dates.
3. Unavailable sources must specify `unavailableReason`; conflicting notices must use `freshnessStatus: 'conflicting'` until resolved by an official order.
4. Run all verification commands below after edits.

## Verification Commands

```bash
npx vitest run src/features/publicCrematoriumFeeExplorer src/learn/LearnRoutes.test.jsx
npx eslint src/features/publicCrematoriumFeeExplorer src/learn/routes/public-crematorium-service-standards-fee-explorer.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/publicCrematoriumFeeExplorer src/learn/routes/public-crematorium-service-standards-fee-explorer.js
npm run build
```
