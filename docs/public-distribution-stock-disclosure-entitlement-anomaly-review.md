# Public Distribution Stock Disclosure and Entitlement Anomaly Review (#7489)

## Overview
This level-3 Civic Help Setu capability provides a configurable, multi-stage citizen workflow at:
- **Route**: `/learn/public-distribution-stock-disclosure-entitlement-anomaly-review`
- **Auto-discovery file**: `src/learn/routes/public-distribution-stock-disclosure-entitlement-anomaly-review.js`
- **Feature module**: `src/features/pdsStockDisclosureAnomalyReview/`

It complements (without modifying) existing PDS workspaces such as `/pds-shops`, `/pds-inspection-disclosure`, `/pds-epos-case-builder`, `/pds-weighing-scale-tracker`, `/nfsa-ration-workspace`, `/ration-portability-troubleshooter`, and `/learn/fair-price-shop-stock-entitlement-verification`.

---

## Core Ethical & Architecture Invariants

1. **Anti-Hallucination / No Live Stock Feed**: Never claims, estimates, or fetches live Fair Price Shop stock or individual ration card balances.
2. **Uncertainty & Conflict Visibility**: Official sources carry explicit freshness states (`verified`, `aging`, `stale`, `incomplete`, `conflicting`, `unavailable`). Uncertain rules (e.g. conflicting state top-ups in Karnataka, unavailable snapshots in Odisha, stale Delhi notices, incomplete West Bengal metadata) are never shown as confirmed facts.
3. **Strict Separation of Official vs Community Data**: Unverified community observations are stored in a separate persistence bucket (`communityReports`), quarantined visually in Tab 5, automatically decay to archived status after the configured window (default `48 hours`), and can never rewrite official stock figures or confirm a violation.
4. **Zero-PII / Data Minimization**: Reference and FPS-code fields reject Aadhaar numbers, 10-digit mobile numbers, PAN, email addresses, and raw ration card numbers. Free-text fields auto-redact Aadhaar, ration card numbers, PAN, phone numbers, email addresses, OTP codes, and labeled names before saving locally.
5. **Local-Only Persistence**: Stored in `localStorage` under `chs.pds_stock_anomaly_review.v1` with corrupt-payload recovery, memory fallback for SSR/private browsing, and a one-click **Delete Saved Local Data** purge control.

---

## Configurable Workflow & Data Model

### Six-Stage Pipeline (`schema.js`)
1. **Jurisdiction & Rule Baseline** — Select state/UT, card category (`AAY`, `PHH`, `STATE_PRIORITY`, `UNKNOWN`), household units, and review source cautions.
2. **Stock Disclosure Capture** — Enter publicly displayed opening stock, allocation received, distributed quantity, closing balance, and optional e-PoS balance. Blank fields remain `null` (`indeterminate`).
3. **Entitlement & Balance Check** — Configurable thresholds (`balanceToleranceKg`, `stockBoardStaleDays`, `communityDecayHours`, `communityConsensusMinCount`). Checks arithmetic variance, negative balance, stale board date, entitlement shortfall, zero-tariff overcharging, missing printed slip, and biometric failure without exception fallback.
4. **Community Cross-Check (Separated)** — Quarantined unverified reports with 48-hour decay and consensus cross-check indicator.
5. **Authority Routing & Preparation** — Five-tier escalation ladder mapped by state (FPS Licensee → Supply Inspector / FSO / TSO → SDM / Tahsildar / SDO → DSO / CSO / Deputy Director → State Food Commission / Vigilance).
6. **Follow-Up & Audit Trail** — Enforced review-state transitions (`ALLOWED_REVIEW_TRANSITIONS`), provenance tags (`illustrative_sample` / `user_entered_review`), and formula-safe Text/CSV/JSON exports.

---

## File Map

| File | Responsibility |
| --- | --- |
| `src/learn/routes/public-distribution-stock-disclosure-entitlement-anomaly-review.js` | Auto-discovered Learn route entry |
| `schema.js` | Enums, 6-stage workflow metadata, transition matrix, validators |
| `privacy.js` | PII detection/redaction, HTTPS URL validation, CSV formula escaping |
| `catalog.js` | Jurisdiction profiles, official HTTPS sources, checklist, illustrative samples |
| `engine.js` | Freshness engine, entitlement resolver, stock analyzer, anomaly detector, community decay, escalation router, exports |
| `storage.js` | Versioned localStorage persistence with corrupt-payload recovery |
| `translations.js` | English/Hindi UI copy and PDS glossary |
| `ReviewPanels.jsx` | Five responsive accessible workflow panels |
| `PdsStockDisclosureAnomalyReview.jsx` | Workspace shell, keyboard tabs, offline/loading/error states, live region |
| `workspace.css` | Accessible high-contrast responsive styling + print & reduced-motion rules |
| `privacyAndSchema.test.js` | Privacy, schema, config, and storage recovery tests |
| `engine.test.js` | Freshness, entitlement, stock math, anomaly, transition, and export tests |
| `PdsStockDisclosureAnomalyReview.test.jsx` | End-to-end React Testing Library user journey tests |
| `PdsStockDisclosureAnomalyReview.ssr.test.jsx` | SSR rendering, disclaimer, cross-link, and route-uniqueness tests |

---

## Automated Verification Commands

```bash
npx vitest run src/features/pdsStockDisclosureAnomalyReview src/learn/LearnRoutes.test.jsx
npx eslint src/features/pdsStockDisclosureAnomalyReview src/learn/routes/public-distribution-stock-disclosure-entitlement-anomaly-review.js
npm run lint:security
npm run build
```

---

## Manual Verification Checklist

1. Open `/learn/public-distribution-stock-disclosure-entitlement-anomaly-review`.
2. Verify header disclaimers, single `<h1>`, language switch (`English` / `हिन्दी`), and compact print toggle.
3. In **1. Workflow & Authority**, switch between **Uttar Pradesh** (`verified`), **Karnataka** (`conflicting`), **Delhi** (`stale`), **West Bengal** (`incomplete`), and **Odisha** (`unavailable`) and confirm uncertainty banners appear whenever a rule is not verified.
4. In **2. Stock & Anomaly Check**, leave some stock fields blank and run the check → verify the result shows `indeterminate` / `incomplete_data` instead of assuming zero. Then enter opening `300`, received `600`, distributed `280`, closing `650`, observed `15`, slip `No`, and check that mismatches and unconfirmed review signals appear.
5. Update **Configurable Review Thresholds** (e.g., set tolerance to `5` kg) and confirm validation rejects negative numbers.
6. Toggle checklist items, reload the page, and confirm persistence in `localStorage`.
7. In **3. Sources & Freshness**, filter by `Conflicting`, `Unavailable`, and `Stale (>180 days)` and generate a local **Source Correction Report Draft**.
8. In **4. Review Register**, click **Load Illustrative Samples**, add a custom entry containing a dummy phone number (e.g., `9876543210`) in notes, confirm `[REDACTED-PHONE]` appears, transition states using allowed buttons, preview Text/CSV/JSON exports, and test **Delete Saved Local Data**.
9. In **5. Community Reports & Help**, confirm the dashed quarantine notice, fresh vs archived (>48h) report buckets, consensus signal banner, and working cross-links to existing PDS pages.
10. Verify keyboard navigation (`Tab`, `ArrowRight`, `ArrowLeft`, `Home`, `End`) across tabs and responsive layout at narrow mobile width (`<= 640px`).
