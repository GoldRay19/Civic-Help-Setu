export default [
  {
    path: 'ewaste-authorization-directory',
    title: 'Authorised E-Waste Collection & Producer Responsibility Directory',
    summary:
      'Find authorised collection channels, check producer take-back options, confirm source dates, and prepare a complaint about improper disposal.',
    load: () => import('../../features/ewasteAuthorizationDirectory/EwasteAuthorizationDirectoryPage.jsx'),
  },
];
