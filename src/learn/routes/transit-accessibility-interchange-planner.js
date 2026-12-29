export default [
  {
    path: 'transit-accessibility-interchange-planner',
    title: 'Public Transit Accessibility Journey and Lift Status Planner',
    summary: 'Compare source-linked station access and transfer paths, review lift notices, and export a private journey summary with unknown or stale details clearly marked.',
    load: () => import('../../features/transitInterchangePlanner/Workspace.jsx'),
  },
];
