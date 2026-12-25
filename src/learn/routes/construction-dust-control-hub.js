export default [
  {
    path: 'construction-dust-control-hub',
    title: 'Construction dust control notice & evidence hub',
    summary:
      'Record privacy-safe dust and debris observations, route across municipal and pollution authorities, check advisory freshness, and coordinate repeat follow-ups.',
    load: () => import('../../features/constructionDustHub/DustControlHub.jsx'),
  },
];
