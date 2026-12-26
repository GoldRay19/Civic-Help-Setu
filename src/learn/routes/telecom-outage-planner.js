export default [
  {
    path: 'telecom-outage-planner',
    title: 'Telecom outage evidence and complaint escalation planner',
    summary:
      'Log intermittent mobile, broadband or landline service, reconcile tickets and prepare a private evidence bundle for India.',
    load: () => import('../../features/telecomOutage/Planner.jsx'),
  },
];
