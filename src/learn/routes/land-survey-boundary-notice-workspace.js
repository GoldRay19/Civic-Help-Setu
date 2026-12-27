export default [
  {
    path: 'land-survey-boundary-notice-workspace',
    title: 'Land Survey Boundary Notice & Objection Preparation Workspace',
    summary:
      'Organize user-entered land survey notices, compare map versions, track hearing changes, prepare record requests or objections, and export a masked summary with dated official portal links. Does not determine ownership, boundaries, or legal rights.',
    load: () => import('../../features/landSurveyBoundaryNotice/LandSurveyNoticeWorkspace.jsx'),
  },
];
