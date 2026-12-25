export default [
  {
    path: 'drainage-catchment-desilting-explorer',
    title: 'Public Drainage Catchment Maintenance Plan & Ward-Level Desilting Accountability Explorer',
    summary:
      'Explore drainage maintenance workflow stages, jurisdiction-specific versioned guidance, source provenance flags (stale, missing, conflicting, unavailable), separate official data vs resident observations vs private notes, and printable redacted enquiry checklists.',
    load: () => import('../../features/drainageCatchmentDesilting/DrainageCatchmentExplorer.jsx'),
  },
];
