/**
 * @file public-distribution-stock-disclosure-entitlement-anomaly-review.js
 * @description Auto-discovered Learn route entry for Issue #7489.
 */

export default [
  {
    path: 'public-distribution-stock-disclosure-entitlement-anomaly-review',
    title: 'Public Distribution Stock Disclosure & Entitlement Anomaly Review',
    summary:
      'Configurable multi-stage citizen workflow for jurisdiction-aware ration entitlement checks, stock board balance reconciliation, official source freshness and conflict review, authority escalation mapping, and strictly separated unverified community observations. Local aid only — no live stock feed or official submission.',
    load: () =>
      import(
        '../../features/pdsStockDisclosureAnomalyReview/PdsStockDisclosureAnomalyReview.jsx'
      ),
  },
];
