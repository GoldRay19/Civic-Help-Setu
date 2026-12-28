export default [
  {
    path: 'cremation-ground-emission-monitoring-disclosure',
    title: 'Public Cremation Ground Environmental Compliance & Emission Monitoring Disclosure',
    summary:
      'Explore dated environmental permissions, operating conditions, published emission monitoring records, corrective notices, stale or unavailable source flags, and official complaint/RTI routes — without unsupported compliance conclusions.',
    load: () =>
      import(
        '../../features/cremationEmissionMonitoringDisclosure/CremationEmissionDisclosure.jsx'
      ),
  },
];
