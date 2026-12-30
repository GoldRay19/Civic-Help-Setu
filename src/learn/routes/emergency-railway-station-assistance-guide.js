export default [
  {
    path: 'emergency-railway-station-assistance-guide',
    title: 'Emergency Railway Station Accessibility Assistance & Passenger Welfare Guide',
    summary:
      'Station-scoped guide to official Indian Railways and national welfare assistance channels (139, RailMadad, NTES, 112, 1098, 14567) for stranded passengers, older adults, persons with disabilities, and families during major rail disruptions, with source dates, outdated/missing/unavailable states, and privacy-safe offline cards.',
    load: () =>
      import(
        '../../features/emergencyRailwayStationAssistanceGuide/EmergencyRailwayStationAssistanceGuide.jsx'
      ),
  },
];
