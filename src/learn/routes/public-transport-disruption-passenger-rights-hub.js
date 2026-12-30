export default [
  {
    path: 'public-transport-disruption-passenger-rights-hub',
    title: 'Public Transport Emergency Continuity & Passenger Rights Hub',
    summary:
      'Official-source emergency route and service notices with operator and service-area filters, stale and withdrawn notice suppression, accessible travel information, passenger guidance, and clearly unverified community reports across bus, metro, and rail. No live vehicle positions or community-approved evacuation routes.',
    load: () =>
      import(
        '../../features/publicTransportDisruptionHub/PublicTransportDisruptionHub.jsx'
      ),
  },
];
