# State Scheme Eligibility Source Comparison and Change Log

Issue: #7898

## Route & Module

- **Route**: `/learn/state-scheme-eligibility-source-comparison-change-log` (auto-discovered via [`src/learn/routes/state-scheme-eligibility-source-comparison-change-log.js`](../src/learn/routes/state-scheme-eligibility-source-comparison-change-log.js); zero edits to `src/App.jsx` or shared pages).
- **Feature directory**: [`src/features/stateSchemeSourceComparison/`](../src/features/stateSchemeSourceComparison/)

## Key Files

| File | Purpose |
|---|---|
| `schema.js` | Dimensions, statuses, plain-language steps, safeguard notices, real ISO calendar validation, HTTPS `.gov.in` / `.nic.in` / `.sansad.in` check, sensitive-data detector/redactor, and draft-update validator. |
| `catalog.js` | 5 state women's direct financial assistance schemes (`MH`, `KA`, `TN`, `WB`, `MP`) referencing official HTTPS `.gov.in` portals, recorded revision snapshots, an intra-scheme age-bracket conflict (`MH`), a missing G.O. PDF (`KA`), and a stale verification record (`TN`). |
| `engine.js` | Deterministic source freshness checks, catalog validation, intra-scheme conflict handling, cross-state variation flags, revision diffing (reusing `computeServiceRuleDiff`), and unsupported-conclusion guardrails. |
| `ComparisonPanels.jsx` | Single-DOM responsive comparison table (`data-scheme-label` stacked cards on mobile), change log panel, official sources registry, and plain-language review checklist + local-only source draft form. |
| `StateSchemeSourceComparison.jsx` | Reusable accessible workspace reusing `StandardPageHeader` and `AsyncStatePanel`, with keyboard tab navigation (`ArrowRight`, `ArrowLeft`, `Home`, `End`), offline banner, session-only boolean checklist persistence, and loading/empty/error/retry states. |
| `workspace.css` | Dark/light theme token support, responsive stacked mobile cards (`<= 720px`), high-contrast `:focus-visible`, `prefers-reduced-motion`, and `@media print`. |
| `index.js` | Public barrel export for reuse across other pages/modules. |

## Maintenance & Verification Policy

1. Add or update only authoritative HTTPS `.gov.in`, `.nic.in`, or `.sansad.in` URLs. Never invent GR/G.O. serial numbers, deep PDF links, income caps, or age limits.
2. Mark unknown criteria as `value: null` with `status: 'missing'` or `'unverified'`, and unretrieved documents with `url: null` and `status: 'unavailable'`.
3. Use `datePrecision: 'month'` whenever only the month/year of a notification is confirmed.
4. Preserve superseded historical snapshots in `revisions` rather than overwriting them. Two snapshots sharing the same `effectiveDate` trigger an equal-date conflict block.
5. Never add personal or applicant-data fields (Aadhaar, PAN, ration card, phone, email, bank/UPI, income figures).
6. Review source records every 90 days (stale warning fires automatically after 180 days by default).

## Local Checks

```bash
npx vitest run src/features/stateSchemeSourceComparison src/learn/LearnRoutes.test.jsx
npx eslint src/features/stateSchemeSourceComparison src/learn/routes/state-scheme-eligibility-source-comparison-change-log.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/stateSchemeSourceComparison src/learn/routes/state-scheme-eligibility-source-comparison-change-log.js
```
