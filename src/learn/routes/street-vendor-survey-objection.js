export default [
  {
    path: 'street-vendor-survey-objection',
    title: 'Street vendor survey objection & certificate renewal workspace',
    summary:
      'Organize survey records, certificate details, renewal delays, zone revisions, evidence checklists, hearings, and masked offline summaries.',
    load: () => import('../../features/streetVendorSurveyObjection/StreetVendorSurveyWorkspace.jsx'),
  },
];
