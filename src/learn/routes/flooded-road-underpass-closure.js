export default [
  {
    path: 'flooded-road-underpass-closure',
    title: 'Flooded Road and Underpass Closure Verification Tool',
    summary:
      'Approximate-location reporting and verification workflow for waterlogged roads, submerged underpasses, and official closures with duplicate clustering, staleness and conflict guards, and strict safe-route refusal.',
    load: () => import('../../features/floodedRoadClosure/FloodedRoadClosureTool.jsx'),
  },
];
