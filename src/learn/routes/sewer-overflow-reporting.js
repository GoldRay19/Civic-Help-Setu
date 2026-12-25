export default [
  {
    path: 'sewer-overflow-reporting',
    title: 'Sewer overflow and wastewater reporting',
    summary:
      'Prepare a private location-aware incident log, check sanitation contacts and revisit closure evidence.',
    load: () => import('../../features/sewerOverflow/Navigator.jsx'),
  },
];
