export default [
  {
    path: 'government-museum-collection-access-navigator',
    title:
      'Government Museum Collection Access, Reproduction Permission & Research Request Navigator',
    summary:
      'Multi-institution guide to public museum and archival collection access, reading-room rules, image reproduction permissions, fee verification, accessibility requests, user-entered acknowledgement tracking, metadata correction drafts, and printable visit sheets.',
    load: () =>
      import(
        '../../features/museumCollectionNavigator/MuseumCollectionNavigator.jsx'
      ),
  },
];
