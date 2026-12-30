export default [
  {
    path: 'pds-portability-ration-dispute-assistant-6914',
    title: 'PDS Portability & Ration Entitlement Dispute Assistant (#6914)',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body roles for ONORC ration portability and entitlement disputes, with document preparation, process stages, source freshness checks, privacy-safe drafts, and safe escalation.',
    load: () =>
      import(
        '../../features/pdsPortabilityDisputeAssistant6914/PdsPortabilityDisputeAssistant6914.jsx'
      ),
  },
];
