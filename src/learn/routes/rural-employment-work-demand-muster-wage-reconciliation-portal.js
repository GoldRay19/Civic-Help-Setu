/**
 * @file rural-employment-work-demand-muster-wage-reconciliation-portal.js
 * @description Auto-discovered Learn route entry for issue #5796.
 */

export default [
  {
    path: 'rural-employment-work-demand-muster-wage-reconciliation-portal',
    title: 'State Rural Employment Work Demand, Muster Roll and Wage Delay Reconciliation Portal',
    summary:
      'Independent, jurisdiction-isolated transparency and preparation portal for rural employment work-demand receipts, muster-roll (e-MR) disclosures, wage-delay audit timelines, versioned official notices, and local-only reconciliation packets.',
    load: () =>
      import(
        '../../features/ruralEmploymentReconciliationPortal/RuralEmploymentReconciliationPortal.jsx'
      ),
  },
];
