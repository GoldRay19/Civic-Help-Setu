# State Public Distribution Ration Stock Allocation and Fair Price Shop Exception Monitor (#5801)

## Overview

- **Route**: `/learn/state-pds-ration-stock-allocation-fps-exception-monitor`
- **Auto-discovery file**: `src/learn/routes/state-pds-ration-stock-allocation-fps-exception-monitor.js`
- **Feature directory**: `src/features/statePdsAllocationExceptionMonitor/`

This module helps residents understand state-level Public Distribution System (PDS) ration allocation notices, inspect Fair Price Shop (FPS) exception scenarios, compare document versions, and prepare privacy-safe local notes. It **does not** fetch live e-PoS inventory, approve applications, verify government records, replace official authorities, or submit official grievances.

## Reuse Without Duplication

| Existing Shared Asset | How It Is Reused |
| --- | --- |
| `src/data/pdsShops.js` (`VERIFIED_PDS_SHOPS`) | Read-only import into the unified searchable index so shop directory data is never duplicated. |
| `src/services/sourceVerificationService.js` | Reused for date formatting, verification freshness scoring, and `.gov.in`/`.nic.in` domain checks. |
| `src/services/accessControl.js` | Reused (`roleOf`, `getCurrentActor`, `subscribeActor`) for role-aware admin review gating. |
| `src/services/asyncRetryPolicyService.js` | Reused (`sanitizeErrorMessage`) for safe error handling. |
| `src/utils/safeContent.js` | Reused (`sanitizePlainText`, `safeHttpUrl`) for plain-text safety and HTTPS-only external link validation. |
| `src/components/common/StandardPageHeader.jsx` | Reused for consistent breadcrumbs, single `<h1>`, eyebrow, and header badge layout. |
| `src/components/common/AsyncStatePanel.jsx` | Reused for accessible `LoadingState`, `EmptyState`, and `ErrorState` panels. |

Cross-links connect residents to existing PDS workspaces (`/pds-shops`, `/learn/public-distribution-stock-disclosure-entitlement-anomaly-review`, `/pds-inspection-disclosure`, `/pds-epos-case-builder`, `/pds-weighing-scale-tracker`, `/ration-portability-troubleshooter`).

## Data Ownership, Update Cadence & Source Verification

| Responsibility | Owner & Cadence |
| --- | --- |
| Reference catalog (`catalog.js`) | Civic Help Setu PDS Transparency Maintainers — review at least every **30 days** and after official state circular amendments. |
| Freshness thresholds | `<= 30 days`: Verified current · `31–180 days`: Aging (re-check advised) · `> 180 days`: Stale warning. Explicit flags (`conflicting`, `incomplete`, `unavailable`) override age-based status. |
| Source verification rules | Every external link must use `https://` and point to an official government portal (e.g. `nfsa.gov.in`, `epos.delhi.gov.in`, `fcs.up.gov.in`, `mahaepos.gov.in`, `mahafood.gov.in`). |
| Missing or unpublished data | Stored as `null` and rendered explicitly as **Unavailable — not published by official source**. Never estimated or coerced to `0`. |
| Notice lifecycle & versioning | Replaced notices remain marked `superseded` with `supersededById`; cancelled advisories are marked `withdrawn` with `withdrawnReason`. |
| Cross-authority isolation | Records carry `authorityId` and `jurisdictionKey` (`STATE/District/Municipality`). Cascading filters reset child dropdowns when the parent changes and flag any multi-authority mixing. |
| Admin review workflow | Proposals queue locally; only actors passing `roleOf(actor) === 'admin'` may record review decisions. Approved entries generate PR review notes and never silently modify catalog files. Shared production enforcement requires backend/Firebase rules. |

## Privacy-by-Design Guarantees

- Zero Aadhaar, PAN, phone number, email, OTP, biometric, or full ration card number storage.
- Structured identifier fields (`maskedFpsCode`, `targetCode`) reject sensitive patterns.
- Free-text note and submission fields auto-redact sensitive tokens before local storage.
- Private drafts persist locally under `chs.state_pds_allocation_monitor.v1`, with a **Session-only mode** toggle, corrupt-payload recovery, memory fallback for SSR/restricted browsers, and a two-step **Delete Saved Local Data** purge control.
- CSV exports neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
- Fixtures contain synthetic reference records and public statutory information only — no real citizen PII or credentials.

## Automated Validation

```bash
npx vitest run src/features/statePdsAllocationExceptionMonitor src/learn/LearnRoutes.test.jsx
npx eslint src/features/statePdsAllocationExceptionMonitor src/learn/routes/state-pds-ration-stock-allocation-fps-exception-monitor.js
npm run lint:security
npm run build
```

## Manual Verification Checklist

- [ ] **Mobile layout (`<= 640px`)**: Confirm cards, filter selects, stepper buttons, tables, and visual summary bars stack cleanly with zero page-level horizontal overflow.
- [ ] **Keyboard-only use**: Tab through Skip Link, display toolbar, tabs (`ArrowLeft`/`ArrowRight`/`Home`/`End`), filters, workflow steps, and purge confirmation dialog with visible `:focus-visible` outlines.
- [ ] **Screen-reader labels**: Verify single `<h1>`, `aria-live="polite"` announcements, `role="alert"` on offline/conflict/withdrawn notices, associated `<label htmlFor>`, table `<caption>`/`scope`, and bar-chart `role="img"` labels plus data table alternative.
- [ ] **External-link safety**: Confirm all external government links use `https://` and include `target="_blank" rel="noopener noreferrer"`.
- [ ] **Source freshness & honesty**: Inspect Delhi (`aging`/`stale` + `superseded`), Karnataka (`conflicting`), Odisha (`unavailable`), West Bengal (`incomplete`), and Uttar Pradesh (`withdrawn` example + illustrative fixtures) to confirm no values are estimated.
- [ ] **Draft recovery & privacy**: Enter a draft with a dummy phone (`9876543210`) or Aadhaar (`1234 5678 9012`), reload, confirm the **Resume Saved Draft** banner appears, verify redaction tokens appear, test **Delete Saved Local Data**, and test **Print View** (`@media print`).
- [ ] **Role-aware review**: Confirm guest/citizen sessions see read-only status in Tab 5 and cannot invoke approval actions.
