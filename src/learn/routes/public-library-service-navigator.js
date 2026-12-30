export default [
  {
    path: 'public-library-service-navigator',
    title: 'Public Library Membership, Accessible Resources & Facility Complaint Navigator',
    summary:
      'Plain-language navigator separating public library membership and renewal guidance (with configurable local authority rules), updatable accessible reading and digital-learning resources, and facility complaint pathways with local acknowledgement retention.',
    load: () =>
      import(
        '../../features/publicLibraryServiceNavigator/PublicLibraryServiceNavigator.jsx'
      ),
  },
];
