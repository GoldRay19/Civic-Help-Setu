export default [
  {
    path: 'hospital-feedback-recovery',
    title: 'Government hospital patient feedback and service recovery',
    summary:
      'Where to give feedback or complain about a public hospital, with official sources, plus a practice dashboard of invented records showing private feedback trends and how a fix is checked.',
    load: () => import('../../features/hospitalFeedbackRecovery/Dashboard.jsx'),
  },
];
