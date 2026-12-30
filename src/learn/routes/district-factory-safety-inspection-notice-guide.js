export default [
  {
    path: 'district-factory-safety-inspection-notice-guide',
    title: 'District Factory Safety Inspection Notice and Worker Complaint Escalation Guide',
    summary:
      'Plain-language reference for factory inspection notices, statutory safety records, confidential reporting limits, state/district authority routing, and local-only status milestone tracking.',
    load: () => import('../../features/districtFactorySafetyGuide/Workspace.jsx'),
  },
];
