export default [
  {
    path: 'public-bicycle-sharing-dock-map',
    title: 'Public Bicycle Sharing Dock Availability and Safety Defect Reporting Map',
    summary:
      'Independent civic-information directory for public bicycle sharing docks, separated national-to-agency rules, source provenance and freshness warnings, privacy-safe safety defect drafts, and official operator escalation steps.',
    load: () =>
      import('../../features/publicBicycleSharingMap/PublicBicycleSharingMap.jsx'),
  },
];
