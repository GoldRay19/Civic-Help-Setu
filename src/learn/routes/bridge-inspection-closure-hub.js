export default [
  {
    path: 'bridge-inspection-closure-hub',
    title: 'Bridge Inspection Closure Notice & Alternative Crossing Hub',
    summary:
      'Browse verified bridge inspection notices, vehicle-mode restrictions, authority-approved alternative crossings, accessible walking guidance, conflict alerts, and timestamped notice histories.',
    load: () => import('../../features/bridgeInspectionClosureHub/BridgeClosureHub.jsx'),
  },
];
