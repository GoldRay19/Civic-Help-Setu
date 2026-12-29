/**
 * @file pension-disbursement-reconciliation-missing-payment-resolution.js
 * @description Auto-discovered Learn route entry for Issue #6872.
 */

export default [
  {
    path: 'pension-disbursement-reconciliation-missing-payment-resolution',
    title: 'Pension Disbursement Reconciliation & Missing-Payment Resolution',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body pension authorities with official-source freshness and conflict indicators, monthly disbursement reconciliation, document preparation, escalation pathways, and privacy-minimized local storage. Not a government service or approval guarantee.',
    load: () =>
      import(
        '../../features/pensionDisbursementReconciliation/PensionDisbursementReconciliation.jsx'
      ),
  },
];
