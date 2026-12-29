export default [
  {
    path: 'district-emergency-public-service-restoration',
    title: 'District Emergency Public Service Restoration Dashboard',
    summary: 'Organize district public-service updates, compare source versions, and flag stale or conflicting information without presenting unverified restoration claims as confirmed.',
    load: () => import('../../features/emergencyRestorationDashboard/Dashboard.jsx'),
  },
];
