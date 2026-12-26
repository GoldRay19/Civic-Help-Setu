export default [
  {
    path: 'road-safety-audit',
    title: 'District road safety audit & corrective work follow-up',
    summary:
      'Find authoritative public sources, track document dependencies and milestones, separate official records from community observations, and export a private checklist.',
    load: () => import('../../features/roadSafetyAudit/Explorer.jsx'),
  },
];
