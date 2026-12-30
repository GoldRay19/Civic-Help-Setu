export default [
  {
    path: 'consumer-commission-efiling-readiness',
    title: 'Consumer Commission E-Filing Readiness and Case Progress Assistant',
    summary:
      'Jurisdiction-aware guided workflow covering central, state, district, and local-body consumer redressal pathways, pecuniary/territorial/fee/limitation checks, e-Jagriti document readiness, plain-language case stage explanations, official-source freshness indicators, and privacy-safe local tracking.',
    load: () =>
      import(
        '../../features/consumerCommissionEfilingReadiness/ConsumerCommissionEfilingReadiness.jsx'
      ),
  },
];
