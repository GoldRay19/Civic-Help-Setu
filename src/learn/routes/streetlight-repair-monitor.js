export default [
  {
    path: 'streetlight-repair-monitor',
    title: 'Streetlight failure and repair monitor',
    summary:
      'Map dark stretches by ward, record access concerns and follow up on repeat outages and repairs.',
    load: () => import('../../features/streetlightMonitor/Navigator.jsx'),
  },
];
