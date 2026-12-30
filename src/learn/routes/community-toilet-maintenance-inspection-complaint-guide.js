export default [
  {
    path: 'community-toilet-maintenance-inspection-complaint-guide',
    title: 'Community Toilet Maintenance Inspection & Complaint Guide',
    summary:
      'Document public or community toilet maintenance issues safely, find the responsible municipal office or agency channel with official .gov.in/.nic.in sources and last-verified dates, review escalation steps, and prepare a privacy-safe complaint draft.',
    load: () =>
      import(
        '../../features/communityToiletInspectionGuide/CommunityToiletInspectionGuide.jsx'
      ),
  },
];
