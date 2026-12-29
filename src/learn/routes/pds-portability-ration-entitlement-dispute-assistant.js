/**
 * @file pds-portability-ration-entitlement-dispute-assistant.js
 * @description Auto-discovered Learn route entry for Issue #6874.
 */

export default [
  {
    path: 'pds-portability-ration-entitlement-dispute-assistant',
    title: 'Public Distribution System Portability and Ration Entitlement Dispute Assistant',
    summary:
      'Independent, jurisdiction-aware workflow across central, state, district, and local PDS authorities with ONORC dual-state checks, source-freshness and conflict indicators, privacy-minimized local notes, and safe escalation steps. Not a government service or legal determination.',
    load: () =>
      import(
        '../../features/pdsPortabilityRationDisputeAssistant/PdsPortabilityRationDisputeAssistant.jsx'
      ),
  },
];
