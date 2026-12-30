export default [
  {
    path: 'pds-portability-ration-entitlement-guide',
    title: 'PDS Portability and Ration Entitlement Dispute Assistant',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body roles for ONORC ration portability and entitlement disputes, with document preparation, process stages, source freshness indicators, privacy-safe drafts, and safe escalation.',
    load: () =>
      import(
        '../../features/pdsPortabilityDisputeGuide/PdsPortabilityDisputeAssistant.jsx'
      ),
  },
];
