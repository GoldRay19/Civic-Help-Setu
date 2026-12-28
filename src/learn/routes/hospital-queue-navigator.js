export default [
  {
    path: 'hospital-queue-navigator',
    title: 'Government Hospital Queue Transparency & Appointment Access Navigator',
    summary:
      'Compare hospital OPD appointment channels (ORS, state portals, walk-in tokens, eSanjeevani), token processes, department schedules, accessibility support, and separated 5-tier complaint routes without exposing patient information.',
    load: () => import('../../features/hospitalQueueNavigator/Navigator.jsx'),
  },
];
