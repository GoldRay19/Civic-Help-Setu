export default [
  {
    path: 'emergency-debris-clearance-hub',
    title: 'Emergency Debris Clearance & Blocked Access Coordination Hub',
    summary:
      'Report and coordinate blocked public roads, storm drains, footpaths, and emergency access routes after storms, fires, or incidents using approximate locations, accessible evidence notes, multi-agency routing, sensitive-route protection, and official source freshness checks.',
    load: () =>
      import(
        '../../features/emergencyDebrisClearanceHub/EmergencyDebrisClearanceHub.jsx'
      ),
  },
];
