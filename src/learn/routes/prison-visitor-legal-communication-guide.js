export default [
  {
    path: 'prison-visitor-legal-communication-guide',
    title: 'Prison Visitor Procedure & Legal Communication Guide',
    summary:
      'Jurisdiction-aware public guide to official prison visitor procedures, permitted identity documents, appointment channels, accessibility arrangements, and legal communication routes — with update dates, outdated-link checks, direct-confirmation callouts, and non-approval safeguards.',
    load: () =>
      import(
        '../../features/prisonVisitorLegalCommunicationGuide/PrisonVisitorLegalCommunicationGuide.jsx'
      ),
  },
];
