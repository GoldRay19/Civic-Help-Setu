export default [
  {
    path: 'land-survey-boundary-notice-workspace',
    title: 'Land Survey Boundary Notice & Objection Preparation Workspace',
    summary:
      'Organize official land survey notices, masked parcel references, conflicting map versions, hearing reschedules, joint-parcel parties, and objection checklists with state-specific terminology and portals — without determining ownership or legal rights.',
    load: () => import('../../features/landSurveyBoundaryNotice/LandSurveyNoticeWorkspace.jsx'),
  },
];
