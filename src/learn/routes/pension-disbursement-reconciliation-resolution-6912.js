/**
 * @file pension-disbursement-reconciliation-resolution-6912.js
 * @description Auto-discovered Learn route entry for Issue #6912.
 */

export default [
  {
    path: 'pension-disbursement-reconciliation-resolution-6912',
    title: 'Pension Disbursement Reconciliation & Missing-Payment Resolution (#6912)',
    summary:
      'Independent, jurisdiction-aware guided workflow covering Central, State/UT, District, and Local-Body pension authorities with source freshness, conflict/outage transparency, document checklists, status explainers, payment-cycle reconciliation, safe escalation options, and privacy-minimized local storage. Information/navigation aid only — not a government service or guarantee.',
    load: () =>
      import(
        '../../features/pensionReconciliationResolution6912/PensionReconciliationResolution6912.jsx'
      ),
  },
];
