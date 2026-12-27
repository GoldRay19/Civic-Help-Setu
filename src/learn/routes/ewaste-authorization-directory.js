export default [
  {
    path: 'ewaste-authorization-directory',
    title: 'E-Waste Collection Centre Authorization & Handover Receipt Directory',
    summary:
      'Compare national, state, district, municipal, and producer EPR records with source provenance, amendment history, freshness warnings, and a private handover chronology.',
    load: () => import('../../features/ewasteAuthorizationDirectory/EwasteAuthorizationDirectoryPage.jsx'),
  },
];
