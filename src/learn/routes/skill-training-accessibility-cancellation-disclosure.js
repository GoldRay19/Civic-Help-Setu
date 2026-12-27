export default [
  {
    path: 'skill-training-accessibility-cancellation-disclosure',
    title: 'Public Skill Training Centre Accessibility & Batch Cancellation Disclosure',
    summary:
      'Verified-schema directory of training schedules, accessibility features, batch cancellation notices, amendment history, and learner grievance routes kept separate across national, state, district, municipal, and agency jurisdictions.',
    load: () =>
      import('../../features/skillTrainingDisclosure/SkillTrainingDisclosurePage.jsx'),
  },
];
