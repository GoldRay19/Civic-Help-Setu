export default [
  {
    path: 'public-building-fire-noc-explorer',
    title: 'Public building Fire NOC renewal & inspection record explorer',
    summary:
      'Explore fire-safety clearance records, distinguish provisional clearance, final NOC, renewal, inspection, and compliance notices, inspect mixed-use or conflicting public records, and prepare citizen safety observations without declaring buildings safe or unsafe.',
    load: () => import('../../features/fireNocTransparencyExplorer/FireNocTransparencyExplorer.jsx'),
  },
];
