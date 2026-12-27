export default [
  {
    path: 'government-rural-library-mobile-van-routes',
    title: "Government Rural Library Mobile Van Route Directory",
    summary: "A source-first citizen workspace for government rural library mobile van routes, service stops and schedule notices.",
    load: () => import('../../features/ruralLibraryMobileVan/RuralLibraryMobileVanWorkspace.jsx'),
  },
];
