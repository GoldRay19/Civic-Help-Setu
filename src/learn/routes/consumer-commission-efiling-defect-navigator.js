export default [
  {
    path: 'consumer-commission-efiling-defect-navigator',
    title: 'Consumer Commission E-Filing Readiness & Case Defect Rectification Navigator',
    summary:
      'Prepare jurisdiction-separated e-filing checklists, track scrutiny defect notices (marked as user-entered notes), organize redacted evidence metadata and chronologies, verify official source freshness and amendments, and print a summary.',
    load: () =>
      import(
        '../../features/consumerCommissionEfilingNavigator/ConsumerCommissionEfilingNavigator.jsx'
      ),
  },
];
