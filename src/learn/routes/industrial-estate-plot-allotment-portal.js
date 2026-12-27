export default [
  {
    path: 'industrial-estate-plot-allotment-portal',
    title: 'Government Industrial Estate Plot Allotment & Infrastructure Disclosure Portal',
    summary:
      'Transparent directory of published industrial estate plot allotment rules, criteria linked to official notices, separated water/power/road/drainage/waste readiness, fees and refund rules, linked corrigenda and cancellation versions, checklists, grievance channels, unit-normalized comparisons, and source-health flags.',
    load: () => import('../../features/industrialEstatePlotPortal/IndustrialEstatePlotPortal.jsx'),
  },
];
