export default [
  {
    path: 'public-library-service-guide',
    title: 'Public Library Membership and Accessible Collection Guide',
    summary:
      'Authority-specific membership guidance, accessible formats, source-linked catalogue references and book-request preparation.',
    load: () => import('../../features/nsoc26-3179-library/PublicLibraryServiceGuide.jsx'),
  },
];
