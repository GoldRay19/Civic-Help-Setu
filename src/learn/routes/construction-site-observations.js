export default [
  {
    path: 'construction-site-observations',
    title: 'Construction-site dust observations and authority referral',
    summary: 'Log visible controls from a safe distance, check local guidance and prepare a private complaint draft.',
    load: () => import('../../features/constructionDustHub/observations/Workspace.jsx'),
  },
];
