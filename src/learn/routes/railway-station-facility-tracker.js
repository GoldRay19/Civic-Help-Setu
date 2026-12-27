export default [
  {
    path: 'railway-station-facility-tracker',
    title: 'Railway Station Passenger Facility Complaint & Divisional Escalation Tracker',
    summary:
      'Organize official railway complaint references for lifts, drinking water, signage, toilets, and passenger assistance with clear division-specific routing, source freshness, privacy-safe evidence notes, and jurisdiction boundaries.',
    load: () =>
      import(
        '../../features/railwayStationFacilityTracker/RailwayStationFacilityTracker.jsx'
      ),
  },
];
