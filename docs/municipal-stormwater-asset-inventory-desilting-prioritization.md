# Municipal Stormwater Asset Inventory and Catchment-Level Desilting Prioritization Model (#5794)

## Overview

- **Route**: `/learn/municipal-stormwater-asset-inventory-desilting-prioritization`
- **Auto-discovery file**: `src/learn/routes/municipal-stormwater-asset-inventory-desilting-prioritization.js`
- **Feature directory**: `src/features/municipalStormwaterDesiltingPrioritization/`

This transparency module helps residents understand municipal stormwater asset inventories, inspect a transparent catchment-level desilting prioritization model (which refuses to rank catchments when required inputs are unpublished), compare active/superseded/withdrawn notices side by side, and prepare privacy-safe local enquiry packets.

Civic Help Setu **does not** approve applications, verify government records, stream live rainfall/sensor feeds, dispatch field crews, issue work orders, or submit complaints to any municipal authority.

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/data/stormwaterSourceCatalog.js` (`STORMWATER_SOURCE_CATALOG`) | Read-only import into the searchable index with freshness checks and conflict flags preserved. |
| `src/data/drainageCatchmentAuditData.js` (`CATCHMENT_RECORDS`, `MAINTENANCE_PACKAGES`, `MUNICIPAL_JURISDICTIONS`, `OFFICIAL_SOURCES`, `MONSOON_NOTICES`) | Read-only import linking catchments and planned-vs-certified desilting templates without duplicating upstream data. |
| `src/constants/stormwaterAccountability.js` (`PROHIBITED_PII_PATTERNS`) | Reused inside `privacy.js` to detect and redact sensitive identifiers before local persistence. |
| `src/services/sourceVerificationService.js` | Reused (`formatVerificationDate`, `inspectOfficialSource`) for deterministic date formatting and official `.gov.in`/`.nic.in` domain checks. |
| `src/services/accessControl.js` | Reused (`getCurrentActor`, `roleOf`, `subscribeActor`) for role-aware administrative review gating. |
| `src/services/asyncRetryPolicyService.js` | Reused (`sanitizeErrorMessage`) for safe error handling. |
| `src/utils/safeContent.js` | Reused (`safeHttpUrl`, `sanitizePlainText`) for plain-text safety and HTTPS-only external link validation. |
| `src/components/common/StandardPageHeader.jsx` | Reused for consistent breadcrumbs, single `<h1>`, eyebrow, and header badge layout. |
| `src/components/common/AsyncStatePanel.jsx` | Reused for accessible `LoadingState`, `EmptyState`, and `ErrorState` panels. |

Cross-links connect residents to `/stormwater-accountability`, `/learn/drainage-catchment-desilting-explorer`, `/learn/ward-drain-register`, `/learn/municipal-drain-work-order-transparency`, `/learn/municipal-drainage-outfall-directory`, and `/municipal-desilting-schedule`.

## Prioritization Model Transparency & Limits

Model identifier: `illustrative-weighted-v1.0`

| Criterion | Weight | Input Scale |
| --- | --- | --- |
| Flood Recurrence History | 30% | 0–100 |
| Published Siltation Ratio | 25% | 0–100% |
| Outfall / Tidal Bottleneck Risk | 20% | 0–100 |
| Critical Facility Exposure | 15% | 0–100 |
| Time Since Last Verified Desilting | 10% | 0 days → 0, ≥ 365 days → 100 |

- Score tiers: `75–100` Critical · `55–74` High · `35–54` Medium · `0–34` Low.
- **Missing-data invariant**: If any of the 5 inputs is `null`, blank, or unpublished, the engine returns `rankable: false`, `score: null`, `tier: 'insufficient_data'`, and lists `missingInputs`. Values are **never** estimated or coerced to `0`.
- All scores are illustrative citizen decision-support figures only; official desilting priority, funding, and tender decisions rest exclusively with the competent municipality.

## Data Ownership, Update Cadence & Source Verification

| Responsibility | Owner & Cadence |
| --- | --- |
| Reference catalog (`catalog.js`) | Civic Help Setu Stormwater Transparency Maintainers — review at least every **30 days** and before/after monsoon circulars. |
| Freshness thresholds | `<= 30 days`: Verified · `31–180 days`: Aging (re-check advised) · `> 180 days`: Stale warning. Explicit `conflicting`, `incomplete`, and `unavailable` flags always override age-based status. |
| Source verification rules | External links must use `https://` on recognized official government domains (`.gov.in` / `.nic.in`). |
| Missing or unpublished data | Stored as `null` and rendered explicitly as **Unavailable — not published by official source**. |
| Notice lifecycle & versioning | Replaced circulars remain visible as `superseded` with `supersededById`; cancelled/broken mirrors remain visible as `withdrawn` with `withdrawnReason`. |
| Cross-authority isolation | Every record carries `authorityId` and `jurisdictionKey` (`STATE/District/Municipality`). Cascading filters reset child dropdowns and show an alert when multiple authorities appear together. |
| Admin review workflow | Proposals queue locally. Only sessions passing `roleOf(actor) === 'admin'` may record review decisions. Approvals produce PR draft notes and never silently overwrite `catalog.js`. Shared production enforcement requires backend/Firebase security rules. |

## Privacy-by-Design Guarantees

- Zero Aadhaar, PAN, phone number, email, OTP, password, bank/IFSC/UPI, vehicle plate, exact house/flat address, GPS coordinate, or personal name storage.
- Structured asset/drain code inputs reject sensitive identifier patterns.
- Free-text note and submission fields auto-redact prohibited patterns before local save.
- Private drafts persist locally under `chs.municipal_stormwater_desilting_prioritization.v1`, with a **Session-only mode** toggle, corrupt-payload recovery, memory fallback for SSR/restricted browsers, and a two-step **Delete Saved Local Data** purge dialog.
- CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
- Fixtures contain synthetic templates and public official portal links only — no real citizen PII, credentials, or sensitive infrastructure secrets.

## Automated Validation

```bash
npx vitest run src/features/municipalStormwaterDesiltingPrioritization src/learn/LearnRoutes.test.jsx
npx eslint src/features/municipalStormwaterDesiltingPrioritization src/learn/routes/municipal-stormwater-asset-inventory-desilting-prioritization.js
npm run lint:security
npm run build
```

## Manual Verification Checklist

- [ ] **Mobile layout (`<= 640px`)**: Verify cards, filter controls, tabs, visual summary bars, and tables stack cleanly without horizontal page overflow.
- [ ] **Keyboard-only use**: Tab through Skip Link, display toolbar, tablist (`ArrowLeft`/`ArrowRight`/`Home`/`End`), cascading filters, workflow steps, and purge confirmation dialog with visible `:focus-visible` outlines.
- [ ] **Screen-reader labels**: Confirm single `<h1>`, `aria-live="polite"` announcements, `role="alert"` on offline/conflict/withdrawn banners, associated `<label htmlFor>`, table `<caption>`/`scope`, and bar-chart `role="img"` labels plus data-table toggle.
- [ ] **External-link safety**: Confirm all official portal links use `https://` with `target="_blank" rel="noopener noreferrer"`.
- [ ] **Source freshness & honesty**: Check BMC (`verified` + `superseded`), MCD (`conflicting` + `withdrawn`), BBMP (`aging` + `insufficient_data`), GCC (`incomplete`), and UP/LNN (`stale`) to verify missing data is never estimated.
- [ ] **Draft recovery & privacy**: Enter a draft containing a dummy phone (`9876543210`), reload, confirm **Resume Saved Draft** appears, verify automatic redaction, test **Delete Saved Local Data**, and test **Print-Friendly View** + exit button.
- [ ] **Role-aware review**: Confirm guest/citizen sessions see read-only review status in Tab 5 and cannot invoke approval actions; confirm admin sessions can record decisions and inspect the audit trail.
