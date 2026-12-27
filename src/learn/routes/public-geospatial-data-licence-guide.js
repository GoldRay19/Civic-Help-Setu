export default [
  {
    path: 'public-geospatial-data-licence-guide',
    title: 'Public Geospatial Data Licence & Reuse Permission Decision Guide',
    summary:
      'Catalogue public geospatial datasets, compare licence and reuse permissions side by side, check metadata completeness and multi-custodian conflicts, generate compliant text attribution and source-linked clarification checklists, review location privacy risks, and maintain a local correction audit trail.',
    load: () =>
      import('../../features/geospatialLicenceGuide/GeospatialLicenceGuide.jsx'),
  },
];
