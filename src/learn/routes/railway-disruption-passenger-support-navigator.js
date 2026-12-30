export default [
  {
    path: 'railway-disruption-passenger-support-navigator',
    title: 'Railway Disruption & Stranded Passenger Support Navigator',
    summary:
      'Low-bandwidth passenger support guide for major rail disruptions and emergencies with official alerts, station assistance, helpline 139, accessibility support, refund/TDR and complaint channels, duplicate notice checks, unavailable-contact fallbacks, multilingual UI, and offline reference cards. Does not provide real-time train status.',
    load: () =>
      import(
        '../../features/railwayDisruptionSupport/RailwayDisruptionSupportNavigator.jsx'
      ),
  },
];
