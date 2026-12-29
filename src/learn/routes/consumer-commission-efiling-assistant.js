export default [
  {
    path: 'consumer-commission-efiling-assistant',
    title: 'Consumer Commission e-filing readiness and case progress assistant',
    summary:
      'Jurisdiction-aware guidance across central, state, district, and local-body consumer authorities, e-Jagriti process stages, Rule 7 vs G.S.R. 912(E) conflict alerts, privacy-safe preparation packets, and source freshness indicators.',
    load: () => import('../../features/consumerCommissionEfilingAssistant/Workspace.jsx'),
  },
];
