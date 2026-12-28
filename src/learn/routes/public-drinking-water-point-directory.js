export default [
  {
    path: 'public-drinking-water-point-directory',
    title: 'Public Drinking-Water Point Accessibility and Functionality Directory',
    summary: 'Search public water points by locality and accessibility, review dated laboratory evidence separately from operational status, and submit timestamped maintenance reports or directory corrections.',
    load: () => import('../../features/nsoc26-1108-water-point-directory/PublicWaterPointDirectory.jsx'),
  },
];
