export default [
  {
    path: 'urban-flood-continuity',
    title: 'Urban flood relief camps and essential services',
    summary:
      'Find ward shelters, check evacuation assistance, report disruptions and follow verified service updates.',
    load: () => import('../../features/reliefCamps/Directory.jsx'),
  },
];
