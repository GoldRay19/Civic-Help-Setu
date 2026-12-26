# Disaster Compensation Government Order & Beneficiary Category Explorer (#6240)

Route: `/learn/disaster-compensation-orders` (auto-registered via `src/learn/routes/disaster-compensation-orders.js`).

## Overview

This feature indexes publicly referenced central and state disaster relief frameworks so citizens, journalists, and civic editors can compare beneficiary categories, assistance ceilings, amendments, overlapping rules, and official grievance channels across financial years without mixing nominal amounts or guaranteeing eligibility.

## Files Added

- `src/learn/routes/disaster-compensation-orders.js` — Route registration (no edits to `src/App.jsx` or shared menus).
- `src/features/disasterOrders/orders.js` — Provenance-tracked order records, overlap rules, grievance routes, and multilingual summary metadata.
- `src/features/disasterOrders/engine.js` — Schema validation, freshness/period logic, filtering/indexing, supersession chain resolution, non-mixing FY comparison, privacy redaction, and safe JSON/CSV/text citation exporters.
- `src/features/disasterOrders/Explorer.jsx` — Accessible, responsive, print-friendly explorer UI with loading, empty, error, stale, and unavailable-source states.
- `src/features/disasterOrders/orders.css` — Theme-token-aware styles with `@media print` support.
- `src/features/disasterOrders/engine.test.js` — Unit tests.
- `src/features/disasterOrders/Explorer.test.jsx` — Integration tests.
- `src/features/disasterOrders/Explorer.ssr.test.jsx` — SSR & route uniqueness tests.
- `docs/disaster-compensation-orders.md` — This maintenance and provenance guide.

## Data Provenance & Authoritative Sources

Every substantive ceiling or policy statement in `src/features/disasterOrders/orders.js` requires an `https://` official portal URL, publication date, effective date, last-verified date, and clause-level `sourceRef`.

| Record ID | Authority | Official Portal | Verification Policy |
| --- | --- | --- | --- |
| `mha-sdrf-2022` | MHA (DM Division), GoI (`F.No. 33-03/2020-NDM-I`, 10 Oct 2022) | `https://ndmindia.mha.gov.in/` | 90 days |
| `mha-sdrf-2015` | MHA (DM Division), GoI (`F.No. 32-7/2014-NDM-I`, 8 Apr 2015 — superseded) | `https://ndmindia.mha.gov.in/` | 180 days (historical) |
| `mha-rr-2024` | MHA (DM Division), GoI (`F.No. 33-7/2021-NDM.I`, 14 Aug 2024) | `https://ndmindia.mha.gov.in/` | 90 days (retrospective window; currently flagged stale) |
| `up-rahat-state-companion` | Office of the Relief Commissioner, UP | `https://rahat.up.nic.in/` | 60 days (no unverified rupee top-ups hardcoded) |
| `od-osdma-state-companion` | Revenue & DM Dept. / OSDMA, Odisha | `https://revenue.odisha.gov.in/` | 60 days (no unverified rupee top-ups hardcoded) |
| `mh-rfd-state-companion` | Relief & Rehabilitation Dept. / MSDMA, Maharashtra | `https://disastermanagement.mahait.org/` | 60 days (no unverified rupee top-ups hardcoded) |
| `local-district-intake-channel` | District Collector / Municipal & Block Offices | `https://ndma.gov.in/` | Marked `unavailable` until a live official district feed exists |

**Strict non-fabrication rule:** Never invent government order numbers, rupee ceilings, phone numbers, live camp/office availability, or eligibility outcomes. When state or local amounts are not yet verified directly from a signed PDF, set `amount: null` and `ceilingStatus: 'verify_in_official_order'`.

## Editorial Review & Maintenance Workflow

1. **Adding or updating an order**
   - Append the new record in `GOVERNMENT_ORDERS` with unique `id`, `orderNumber`, `https://` `sourceUrl`, `publicationDate`, `effectiveDate`, `effectiveEndDate` (or `null`), `lastVerifiedDate`, `financialYear`, `jurisdictionLevel`, `disasterTypes`, and `categories` (each with exact `sourceRef`).
   - If an order supersedes an earlier one, **do not delete or overwrite** the older record. Set `status: 'superseded'` and `supersededById` on the older record, and `supersedesId` on the newer record.
   - If `effectiveDate` precedes `publicationDate`, set `isRetrospective: true` and provide a clear `retrospectiveNote`.
   - Record every update in `correctionHistory` with date, change type, and short factual note.
2. **Flagging ambiguous clauses**
   - Add an entry to `ambiguityFlags` whenever a clause depends on state adaptation, transition period boundaries (for example, post-2025-26 16th Finance Commission updates), or structural definitions.
3. **Local-language summaries**
   - All non-English summaries (`hi`, `mr`, `or`) must remain marked `validationStatus: 'pending_human_review'` until verified by a qualified bilingual editor. Update `reviewerNote` and `validationStatus: 'verified_editorial'` only after documented review.
4. **Privacy guardrails**
   - Keep personal and confidential information out of `orders.js` and public exports. Optional notes stay in browser memory only and automatically pass through `redactSensitiveNotes` before download.

## Verification Commands

```bash
npx vitest run src/features/disasterOrders src/learn/LearnRoutes.test.jsx
npx eslint src/features/disasterOrders src/learn/routes/disaster-compensation-orders.js
npm run lint:security
npm run build
```
