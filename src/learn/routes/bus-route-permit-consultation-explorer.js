export default [
  {
    path: 'bus-route-permit-consultation-explorer',
    title: 'Public Bus Route Permit Change and Passenger Consultation Notice Explorer',
    summary:
      'Explore published route permit proposals, consultation windows, amendments, and authority responses across national, state, district, municipal, and agency tiers — with source freshness checks, duplicate detection, reviewer audit history, and a guided citizen preparation journey.',
    load: () =>
      import(
        '../../features/busRoutePermitConsultationExplorer/BusRoutePermitConsultationExplorer.jsx'
      ),
  },
];
