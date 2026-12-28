export default [
  {
    path: 'public-event-permission-traffic-diversion-hub',
    title: 'Public Event Permission and Temporary Traffic Diversion Information Hub',
    summary:
      'Jurisdiction-aware, privacy-minimized civic workflow helping residents identify the right authorities, prepare documents, understand approval stages, check official traffic-diversion sources, and find safe escalation options across central, state, district, and local bodies.',
    load: () =>
      import(
        '../../features/publicEventTrafficDiversionHub/PublicEventPermissionTrafficDiversionHub.jsx'
      ),
  },
];
