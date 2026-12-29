export default [
  {
    path: 'water-quality-incident-explainer',
    title: 'Public water quality incident reporting and laboratory result explainer',
    summary:
      'Jurisdiction-aware guidance, BIS IS 10500:2012 lab result explainer, privacy-safe evidence packet, and official source freshness checks.',
    load: () => import('../../features/waterQualityIncidentExplainer/Workspace.jsx'),
  },
];
