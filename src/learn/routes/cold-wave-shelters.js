export default [
  {
    path: 'cold-wave-shelters',
    title: 'Cold wave shelters and essential services',
    summary:
      'Check winter shelter locations, published schedules and contacts for access problems.',
    load: () => import('../../features/coldShelters/Directory.jsx'),
  },
];
