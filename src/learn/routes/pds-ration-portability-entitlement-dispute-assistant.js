export default [
  {
    path: 'pds-ration-portability-entitlement-dispute-assistant',
    title: 'PDS Ration Portability & Entitlement Dispute Assistant',
    summary:
      'State-aware, privacy-safe guided assistant for ONORC ration-card portability, family-member seeding, entitlement verification safeguards, biometric failure fallbacks, Fair Price Shop dealer complaints, and DGRO / State Food Commission escalation.',
    load: () =>
      import(
        '../../features/pdsRationPortabilityAssistant/PdsRationPortabilityAssistant.jsx'
      ),
  },
];
