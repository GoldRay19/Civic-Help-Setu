export default [
  {
    path: 'road-excavation-tracker',
    title: 'Road excavation and restoration tracker',
    summary:
      'Compare public permit dates, utility details, safety barriers and restoration records privately.',
    load: () => import('../../features/roadExcavation/Navigator.jsx'),
  },
];
