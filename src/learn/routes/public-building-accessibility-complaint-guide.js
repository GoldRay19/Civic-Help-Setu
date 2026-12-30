export default [
  {
    path: 'public-building-accessibility-complaint-guide',
    title: 'Public Building Accessibility Barrier Complaint Guide',
    summary:
      'Prepare a plain-language complaint for inaccessible public buildings, entrances, toilets, or service counters. Maps reports to likely authorities, lists official gov.in/nic.in sources with last-verified dates, flags outdated/unavailable or unconfirmed jurisdiction details, and avoids collecting sensitive personal data.',
    load: () =>
      import(
        '../../features/publicBuildingAccessibilityComplaintGuide/Workspace.jsx'
      ),
  },
];
