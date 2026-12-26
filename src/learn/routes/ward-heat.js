export default [
  {
    path: 'ward-heat',
    title: 'Heat action plans and cooling facilities',
    summary:
      'Explore official ward measures and print a heat preparedness card.',
    load: () => import('../../features/wardHeat/Explorer.jsx'),
  },
];
