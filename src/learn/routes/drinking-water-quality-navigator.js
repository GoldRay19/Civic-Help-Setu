export default [
  {
    path: 'drinking-water-quality-navigator',
    title: 'Drinking water quality and contamination response',
    summary:
      'Check sample locations, laboratory readings, official advisories and water supplier contacts.',
    load: () => import('../../features/waterQualityNavigator/Navigator.jsx'),
  },
];
