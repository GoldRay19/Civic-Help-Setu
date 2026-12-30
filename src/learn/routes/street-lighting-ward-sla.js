export default [{
  path: 'street-lighting-ward-sla',
  title: 'Street lighting failure mapping and ward repair monitor',
  summary: 'Map approximate ward cells, record repair events, prepare documents and compare published targets for the relevant authority.',
  load: () => import('../../features/streetLightingWardSla/StreetLightingMonitor.jsx'),
}];
