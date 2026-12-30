export default [
  {
    path: 'public-university-migration-certificate-checklist',
    title: 'Public University Migration Certificate Application Guide',
    summary:
      'A university-aware preparation workspace for checking migration certificate requirements, confirming the issuing authority, preparing documents and following up through official student-support channels.',
    load: () =>
      import('../../features/universityMigrationCertificate/UniversityMigrationCertificateWorkspace.jsx'),
  },
];
