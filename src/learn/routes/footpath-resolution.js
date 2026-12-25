export default [
  {
    path: 'footpath-resolution',
    title: 'Footpath resolution planner',
    summary:
      'Sketch blocked pedestrian links, check a possible detour and follow up on a municipal complaint.',
    load: () => import('../../features/footpathResolution/Navigator.jsx'),
  },
];
