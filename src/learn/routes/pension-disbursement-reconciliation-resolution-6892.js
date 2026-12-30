/**
 * @file pension-disbursement-reconciliation-resolution-6892.js
 * @description Auto-discovered Learn route entry for Issue #6892.
 */

export default [
  {
    path: 'pension-disbursement-reconciliation-resolution-6892',
    title: 'Pension Disbursement Reconciliation & Missing-Payment Guide (#6892)',
    summary:
      'Independent, jurisdiction-aware guided workflow covering Central, State/UT, District, and Local-Body pension authorities (including Civil/CPAO, Defence/SPARSH, EPFO EPS-95, NPS/PFRDA, Railways, Social/NSAP, State Treasury, and Municipal/GP boundaries), with official-source freshness, conflict transparency, payment-cycle reconciliation, preparation checklists, status explainers, and privacy-minimized local storage. Not a government service or guarantee.',
    load: () =>
      import(
        '../../features/pensionReconciliationGuide6892/PensionReconciliationGuide6892.jsx'
      ),
  },
];
