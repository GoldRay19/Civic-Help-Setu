export default [
  {
    path: 'public-university-migration-certificate-checklist',
    title: "Public University Migration Certificate Application Checklist",
    summary: "A source-first citizen workspace for public university migration certificate application preparation and official document checklist.",
    load: () => import('../../features/universityMigrationCertificate/UniversityMigrationCertificateWorkspace.jsx'),
  },
];
