export default [
  {
    path: 'ward-toilet-water-maintenance-audit',
    title: 'Ward-Level Public Toilet Water Availability and Maintenance Audit',
    summary:
      'Ward-scoped public toilet directory with accessibility attributes, water availability status, maintenance notices, freshness verification, jurisdiction-separated audit checklists, PII-safe local observations, and review history.',
    load: () =>
      import('../../features/wardToiletAudit/WardToiletAuditWorkspace.jsx'),
  },
];
