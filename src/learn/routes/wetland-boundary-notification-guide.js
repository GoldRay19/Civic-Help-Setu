export default [
  {
    path: 'wetland-boundary-notification-guide',
    title: 'Wetland Boundary Notification and Citizen Objection Preparation Guide',
    summary:
      'Locate official wetland inventories, Brief Documents, and State/UT Gazette notifications; distinguish mapped indications from legally notified boundaries; and prepare a source-backed factual representation without inferring illegality from map overlays or unverified citizen reports.',
    load: () =>
      import('../../features/wetlandBoundaryGuide/WetlandBoundaryGuide.jsx'),
  },
];
