export default [
  {
    path: 'smart-meter-reconciliation',
    title: 'Smart meter reading dispute and consumption history',
    summary:
      'Check meter changes, rollovers, estimated units and bill adjustments. Prepare a private electricity complaint chronology.',
    load: () => import('../../features/smartMeter/Workspace.jsx'),
  },
];
