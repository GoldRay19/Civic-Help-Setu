export default [
  {
    path: 'public-library-acquisition-explorer',
    title: 'Public District Public Library Collection Development & Acquisition Disclosure Explorer',
    summary:
      'Cross-source disclosure explorer linking collection development policies, public acquisition notices, approved budgets, and published catalogue updates — keeping user suggestions separate from acquisition decisions, with zero personal reading history.',
    load: () =>
      import('../../features/libraryAcquisitionExplorer/LibraryAcquisitionExplorer.jsx'),
  },
];
