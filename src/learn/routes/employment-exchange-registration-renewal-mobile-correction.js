export default [
  {
    path: 'employment-exchange-registration-renewal-mobile-correction',
    title: 'Public Employment Exchange Registration, Renewal and Profile Correction Navigator',
    summary:
      'A state-aware checklist for first registration, profile updates, renewal, contact-detail correction and registration certificate retrieval, with official-channel and source-freshness checks.',
    load: () =>
      import('../../features/employment-exchange-registration-renewal-mobile-correction/Workspace.jsx'),
  },
];
