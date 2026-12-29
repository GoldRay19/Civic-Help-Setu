export default [
  {
    path: 'crz-permission-fisher-grievance-guide',
    title: 'Coastal Regulation Zone Permission and Fisher Community Grievance Guide',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body CRZ authorities, document preparation, process stages, source freshness, transparent edge-case handling, privacy-safe local notes, and safe escalation options.',
    load: () =>
      import(
        '../../features/crzPermissionFisherGrievanceGuide/CrzPermissionFisherGrievanceGuide.jsx'
      ),
  },
];
