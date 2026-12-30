export default [
  {
    path: 'ration-card-member-addition-deletion-guide',
    title: 'Public Ration Card Member Addition and Deletion Guide',
    summary:
      'A jurisdiction-aware, source-first preparation workspace for adding or removing a household member, checking state-specific requirements and tracking official source freshness.',
    load: () =>
      import('../../features/ration-card-member-addition-deletion-guide/Workspace.jsx'),
  },
];
