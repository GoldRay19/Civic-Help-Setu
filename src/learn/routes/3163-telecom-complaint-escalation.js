export default [
  {
    path: '3163-telecom-complaint-escalation',
    title: 'Telecom Service Complaint Escalation and Appellate Authority Route Guide',
    summary:
      'Provider- and circle-aware guide to complaint registration, docket preservation and escalation for Indian telecom services.',
    load: () => import('../../features/3163-telecom-complaint-escalation/Workspace.jsx'),
  },
];