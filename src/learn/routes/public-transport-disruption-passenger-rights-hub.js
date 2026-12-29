export default [
  {
    path: 'public-transport-disruption-passenger-rights-hub',
    title: 'Public Transport Disruption & Passenger Rights Hub',
    summary:
      'Source-backed, jurisdiction-aware hub separating official-format advisories from unverified passenger reports, routing complaints across bus, metro, and rail tiers, reviewing conflicts with a SHA-256 hash-chained audit trail, and minimizing personal data. Informational guidance only — never issues determinations or submits government applications.',
    load: () =>
      import(
        '../../features/publicTransportDisruptionHub/PublicTransportDisruptionHub.jsx'
      ),
  },
];
