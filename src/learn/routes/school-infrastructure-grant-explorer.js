export default [
  {
    path: 'school-infrastructure-grant-explorer',
    title: 'School Infrastructure Grant Utilization & Completion Certificate Explorer',
    summary:
      'Explore public school infrastructure grants, sanction orders, procurement notices, release stages, reported expenditure vs verified physical completion, completion certificates, revision history, data-quality flags, plain-language terminology, and factual missing-record query drafts.',
    load: () =>
      import(
        '../../features/schoolInfrastructureGrantExplorer/SchoolInfrastructureGrantExplorer.jsx'
      ),
  },
];
