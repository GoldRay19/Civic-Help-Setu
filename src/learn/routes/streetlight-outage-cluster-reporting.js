export default [
  {
    path: 'streetlight-outage-cluster-reporting',
    title: 'Public streetlight outage cluster reporting and repair accountability',
    summary: 'Prepare privacy-safe streetlight outage reports, review public work-order evidence and track authority-published repair updates.',
    load: () => import('../../features/streetlight-outage-cluster-reporting/StreetlightOutageWorkspace.jsx'),
  },
];
