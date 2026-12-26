export default [
  {
    path: 'streetlight-outage-cluster-map',
    title: 'Municipal streetlight outage cluster & repair commitment monitoring map',
    summary:
      'Discover official streetlight records, compare versioned jurisdiction rules, separate unverified observations from official disclosures, and export a privacy-safe follow-up checklist.',
    load: () => import('../../features/streetlightOutageClusterMap/ClusterMapWorkspace.jsx'),
  },
];
