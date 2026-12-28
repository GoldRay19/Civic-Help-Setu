export default [
  {
    path: 'public-bus-stop-accessibility-audit',
    title: 'Public Bus Stop Accessibility Audit',
    summary: 'Review stop-level amenities, record moderated passenger observations, and prepare an improvement brief without conflating stop conditions with route or timetable data.',
    load: () => import('../../pages/PublicBusStopAccessibilityAudit.jsx'),
  },
];
