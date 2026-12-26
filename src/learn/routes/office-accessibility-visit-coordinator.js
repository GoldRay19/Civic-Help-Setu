export default [
  {
    path: 'office-accessibility-visit-coordinator',
    title: 'Government Office Accessibility Accommodation Request and Visit Readiness Coordinator',
    summary:
      'Check verified office access details (ramps, lifts, toilets, counters, interpreters, seating, appointments), record visit needs without a diagnosis, generate a checklist and neutral advance request, and submit outdated-facility corrections.',
    load: () =>
      import(
        '../../features/officeAccessibilityVisitCoordinator/OfficeAccessibilityCoordinator.jsx'
      ),
  },
];
