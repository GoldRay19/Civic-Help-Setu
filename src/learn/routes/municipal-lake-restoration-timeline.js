export default [
  {
    path: 'municipal-lake-restoration-timeline',
    title: 'Public Municipal Lake Restoration Contract, Water Quality & Access Timeline',
    summary:
      'Searchable public timeline linking municipal lake works contracts, milestones, water quality reports (with sample dates & sources), restoration notices, public access restrictions (with effective periods), and maintenance handovers with version history, conflict/stale states, editorial review, and safe evidence bundles.',
    load: () =>
      import(
        '../../features/municipalLakeRestorationTimeline/MunicipalLakeRestorationTimeline.jsx'
      ),
  },
];
