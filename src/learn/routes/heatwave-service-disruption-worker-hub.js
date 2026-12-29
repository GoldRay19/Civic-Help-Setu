export default [
  {
    path: 'heatwave-service-disruption-worker-hub',
    title: 'Heatwave Public Service Disruption & Worker Protection Hub',
    summary:
      'Jurisdiction-aware guided workflow for water, power, cooling, and outdoor worker heat-safety issues across central, state, district, and local bodies — with source freshness, data-gap transparency, and privacy-safe preparation.',
    load: () =>
      import('../../features/heatwaveDisruptionWorkerHub/HeatwaveDisruptionWorkerHub.jsx'),
  },
];
