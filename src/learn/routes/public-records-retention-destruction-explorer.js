export default [
  {
    path: 'public-records-retention-destruction-explorer',
    title: 'Public Government Records Retention Schedule & Destruction Notice Transparency Explorer',
    summary:
      'Cross-department transparency explorer linking record classes, retention schedules, authority orders, archival transfer rules, and proposed vs. completed destruction notices with version history, jurisdiction boundaries, and source provenance.',
    load: () =>
      import(
        '../../features/publicRecordsRetentionExplorer/PublicRecordsRetentionExplorer.jsx'
      ),
  },
];
