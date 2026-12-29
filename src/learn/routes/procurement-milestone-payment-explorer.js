export default [
  {
    path: 'procurement-milestone-payment-explorer',
    title: 'Government procurement delivery milestones and payment certificates',
    summary:
      'Link tender awards, delivery milestones, inspection records, payment certificates, and completion notices with explicit provenance, version tracking, inferred-join labels, and editorial moderation.',
    load: () => import('../../features/procurementMilestonePaymentExplorer/Workspace.jsx'),
  },
];
