export default [
  {
    path: 'urban-flooding-hotspot-drainage-dashboard',
    title: 'Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard',
    summary:
      'Jurisdiction-aware guided workflow and accountability dashboard for urban flooding hotspots, central/state/district/local-body authority routing, document preparation, official process stages, source-freshness indicators, privacy-gated local drafts, and safe escalation options.',
    load: () =>
      import(
        '../../features/urbanFloodingHotspotDashboard/UrbanFloodingHotspotDashboard.jsx'
      ),
  },
];
