export default [
  {
    path: 'public-market-trader-licence-workspace',
    title: 'Public Market Trader Licence Fee Revision & Renewal Objection Evidence Workspace',
    summary:
      'Compare versioned municipal market trader licence fee schedules across categories and effective periods, distinguish renewal, category change, penalty, and arrears, flag missing schedule pages and conflicting circulars, capture notices, receipts, partial payments, and objection correspondence, generate a document index and follow-up chronology, and export privacy-redacted evidence summaries.',
    load: () =>
      import(
        '../../features/publicMarketTraderLicenceWorkspace/MarketTraderLicenceWorkspace.jsx'
      ),
  },
];
