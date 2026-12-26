export default [
  {
    path: 'apprenticeship-dispute-workspace',
    title: 'State public apprenticeship contract and stipend dispute workspace',
    summary:
      'Compare jurisdiction-specific apprenticeship rules, official sources, conflict alerts, and prepare a privacy-safe follow-up checklist.',
    load: () => import('../../features/apprenticeshipDispute/Workspace.jsx'),
  },
];
