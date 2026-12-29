export default [
  {
    path: 'state-scholarship-lifecycle-disbursement-reconciliation',
    title: 'Integrated State Scholarship Lifecycle & Disbursement Reconciliation',
    summary:
      'State-aware navigator for scheme discovery, eligibility branching, institution verification, reusable document checklists, correction windows, and payment-status reconciliation using dated official sources.',
    load: () =>
      import(
        '../../features/stateScholarshipLifecycleReconciliation/StateScholarshipLifecycleNavigator.jsx'
      ),
  },
];
