export default [
  {
    path: 'school-fee-receipt-dispute-workspace',
    title: 'School Fee Receipt Dispute & Published Fee Order Comparison Workspace',
    summary:
      'Compare school fee receipts line-by-line against versioned, jurisdiction-specific published fee orders, flag stale, superseded, incomplete, or conflicting notices, organize required versus optional evidence, run privacy-redacted exports, and prepare a neutral clarification memo without claiming official status.',
    load: () =>
      import(
        '../../features/schoolFeeReceiptDisputeWorkspace/SchoolFeeReceiptDisputeWorkspace.jsx'
      ),
  },
];
