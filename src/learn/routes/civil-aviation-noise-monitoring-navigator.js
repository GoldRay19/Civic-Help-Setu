export default [
  {
    path: 'civil-aviation-noise-monitoring-navigator',
    title: 'Civil Aviation Noise Monitoring Report & Community Query Navigator',
    summary:
      'Browse source-linked airport noise monitoring reports, separate measured station readings from modeled contours and anonymized community concerns, compare periods with consistent metrics, and prepare privacy-safe queries for official channels.',
    load: () =>
      import('../../features/civilAviationNoiseMonitoring/CivilAviationNoiseNavigator.jsx'),
  },
];
