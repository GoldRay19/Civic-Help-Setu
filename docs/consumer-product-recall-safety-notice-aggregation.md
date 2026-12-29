# Consumer Product Recall & Public Safety Notice Aggregation (#7488)

## Overview

Route: `/learn/consumer-product-recall-safety-notice-aggregation`

This module implements a **jurisdiction-aware, multi-stage Consumer Product Recall and Public Safety Notice Aggregation** workflow as an isolated `/learn` feature registered via [consumer-product-recall-safety-notice-aggregation.js](file:///Users/rajpatil/Developer/Civic-Help-Setu-fresh/src/learn/routes/consumer-product-recall-safety-notice-aggregation.js). No existing shared application files (`App.jsx` or existing `/product-recalls` pages) are modified.

> **Independent Platform Boundary:** Civic Help Setu does not claim affiliation with CCPA, FSSAI, BIS, CDSCO, or any State FDA/Consumer Commission. It does not issue government safety clearances, make legal determinations, or submit complaints. Individual product/batch entries in `catalog.js` are labeled **Illustrative** practice records paired with real official HTTPS agency portals.

## Architecture & Workflow Stages

1. **Ingestion & Source Triage** — Strictly separates `official_regulator`, `official_manufacturer`, and `user_report` records.
2. **Freshness & Jurisdiction Verification** — Validates strict calendar ISO dates (`YYYY-MM-DD`), computes age relative to the user-selectable reference date, flags aging (>90 days) and stale (>180 days) records, surfaces missing fields transparently, and quarantines `unknown` jurisdiction records from national results.
3. **Conflict & Supersession Review** — Surfaces competing notices side by side (`batchCodes`, `jurisdictionScope`, `severity`, `remedyType`, `verificationDate`, `remedyDeadline`) and records human review decisions in an append-only audit trail.
4. **Citizen Guidance & Authority Routing** — Provides an explainable multi-step product/batch matcher (which **never** issues a safety clearance on missing/unmatched items) and deterministic routing across central regulators, state food/drug authorities, National Consumer Helpline (`1915`), and DCDRC (`e-Daakhil`) when a seller refuses a remedy.
5. **Audit Trail & Privacy-Safe Export** — Persists state locally with automatic PII redaction, formula-injection-neutralized CSV export, and print-friendly declarative summaries.

## Module Layout

| File | Responsibility |
| --- | --- |
| `src/features/consumerProductRecallSafetyNoticeAggregation/schema.js` | Versioned constants, 5-stage metadata, strict ISO date validation, entity validators, and allowed review transition graph |
| `src/features/consumerProductRecallSafetyNoticeAggregation/privacy.js` | PII/secret/reference redaction, HTTPS URL guards, query-stripping share URLs, CSV formula neutralization, storage sanitizers |
| `src/features/consumerProductRecallSafetyNoticeAggregation/catalog.js` | National/state authorities, jurisdiction profiles, 12 illustrative notices (active, amended, superseded, conflicting, stale, missing-batch, unknown-scope, closed), 2 conflict clusters, 2 seeded unverified reports, checklist, glossary |
| `src/features/consumerProductRecallSafetyNoticeAggregation/engine.js` | Pure deterministic logic: freshness/uncertainty evaluation, jurisdiction filtering, explainable batch matching, authority routing, conflict diffing, report intake, immutable audit transitions, stage readiness, CSV export |
| `src/features/consumerProductRecallSafetyNoticeAggregation/storage.js` | Offline-first `localStorage` persistence with pre-save sanitization and in-memory fallback |
| `src/features/consumerProductRecallSafetyNoticeAggregation/translations.js` | Bilingual plain-language copy (`en` / `hi`) with fallback disclosure |
| `src/features/consumerProductRecallSafetyNoticeAggregation/workspace.css` | Scoped `.cpr-*` responsive, accessible, reduced-motion, low-bandwidth, and print styles |
| `src/features/consumerProductRecallSafetyNoticeAggregation/AggregationPanels.jsx` | Modular accessible UI panels for all 8 tabs |
| `src/features/consumerProductRecallSafetyNoticeAggregation/ConsumerProductRecallSafetyNoticeAggregation.jsx` | Main workspace container with keyboard ARIA tablist, live region, offline indicator, and loading/error/retry states |

## Configuration Reference

Defined in `schema.js` and `storage.js`:

| Constant | Default | Purpose |
| --- | --- | --- |
| `SCHEMA_VERSION` | `'2026.12.1'` | Version tag embedded in persisted workspace payloads |
| `DEFAULT_REFERENCE_DATE` | `'2026-12-29'` | Anchor ISO date used for freshness/staleness evaluation (overridable in UI header) |
| `AGING_THRESHOLD_DAYS` | `90` | Days after verification/publication before a notice is marked `aging` |
| `DEFAULT_MAX_AGE_DAYS` | `180` | Days after verification/publication before a notice is marked `stale` |
| `MAX_LOCAL_REPORTS` | `40` | Upper bound on locally persisted unverified citizen reports |
| `MAX_AUDIT_ENTRIES` | `120` | Upper bound on audit trail entries retained per record |
| `MAX_CHECKLIST_ITEMS` | `40` | Upper bound on saved checklist IDs |
| `STORAGE_KEY` | `'chs_consumer_recall_agg_v1'` | `localStorage` key (falls back to memory if blocked or full) |

No environment variables, server secrets, or backend APIs are required.

## Data Separation & Privacy Guarantees

- Citizen observations are forced to `recordOrigin: 'user_report'` during intake, transitions, and storage sanitization. Even after corroboration with an official HTTPS URL, a user report **never** becomes an `official_regulator` record.
- `redactRecallNote` reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` and strips HTML/script tags, emails, phone numbers, Aadhaar, PAN, voter/passport IDs, GPS coordinates, tokens/passwords, OTPs, UPI IDs, IFSC codes, bank account numbers, vehicle plates, house/flat addresses, 15-digit IMEIs, and order/invoice/complaint reference codes.
- All external links pass `safeShareableHttpsUrl` (HTTPS only, query/fragment stripped) and CSV cells pass `escapeCsvCell` to prevent spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
- No `innerHTML`, `dangerouslySetInnerHTML`, `document.write`, or `eval` is used.

## Automated Tests

Run targeted tests, security lint, and build:

```bash
npx vitest run src/features/consumerProductRecallSafetyNoticeAggregation/ src/learn/LearnRoutes.test.jsx
npm run lint:security
npm run build
```

## Manual Verification Notes

1. Open `/learn/consumer-product-recall-safety-notice-aggregation` and confirm the independent-platform banner and 5-stage progress strip render clearly.
2. In **1. Aggregated Notices**:
   - Switch **Jurisdiction / State** from *All States & UTs* to *Maharashtra* and verify `REC-2026-104-REG` appears while `REC-2026-106-TN` and `REC-2026-109-DL` are excluded.
   - Verify `REC-2026-107-UNK` is quarantined by default and appears only when *Show unknown-jurisdiction notices* or *Unknown / Unspecified Jurisdiction* is selected.
   - Toggle *Show superseded notices* to reveal `REC-2026-103-OLD` with its link to replacement `REC-2026-103-NEW`.
   - Change **Reference date** forward by 1 year and verify freshness counts update immediately.
   - Enter a non-matching search term and confirm the empty state explicitly warns it is **not** a safety clearance.
3. In **2. Match Product / Batch**:
   - Click *Load conflict example* and run the check; confirm outcome is `matched_conflicting_notice` with a 3-step trace and `Official safety clearance: No`.
   - Click *Load supersession example* and confirm `matched_superseded_check_replacement`.
4. In **3. Conflicts & Audit**:
   - Inspect the highlighted diff rows comparing source A vs. source B.
   - Attempt to corroborate without an HTTPS URL and verify the validation error appears; enter `https://cdsco.gov.in` + a >=8-character rationale and verify a new append-only audit entry is added without erasing prior entries.
5. In **4. Authority Routing**:
   - Select *Medicines & Home Medical Devices* + *Maharashtra* and verify both `CDSCO` and `MH-FDA` appear in the routing chain.
   - Check *Injury, burn, poisoning, or electric shock involved* to verify the emergency `112` alert.
   - Check *Seller or manufacturer refused recall remedy* to verify `DCDRC (e-Daakhil)` is added.
6. In **5. User Reports (Unverified)**:
   - Type a sample phone number/email/order ID in the note and verify the live privacy-shield warning triggers and saved values show `[REDACTED_...]`.
   - Confirm the report stays in the segregated purple `Unverified User Report` queue.
7. In **6. Checklist & Export**:
   - Check several safety steps, click *Export official notices CSV* to verify download, and test print preview + *Clear local workspace data*.
8. Verify keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) across tabs, toggle Hindi (`हिन्दी`) and verify the fallback disclosure banner, and toggle *Low-bandwidth compact view*.
