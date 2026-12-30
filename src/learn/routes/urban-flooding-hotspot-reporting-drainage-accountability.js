export default [
  {
    path: 'urban-flooding-hotspot-reporting-drainage-accountability',
    title: 'Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (#6915)',
    summary:
      'Jurisdiction-aware guided workflow and accountability aid spanning Central, State, District, and Local Body authorities with source freshness checks, privacy-minimized local drafts, and safe escalation guidance.',
    load: () =>
      import(
        '../../features/urbanFloodingDrainageAccountability/UrbanFloodingDrainageHub.jsx'
      ),
  },
];
