export default [
  {
    path: 'cremation-burial-fee-audit',
    title: 'Public cremation & burial fee receipt audit and refund organizer',
    summary:
      'Compare cremation and burial receipts against published municipal fee schedules by authority, facility class, and effective period, distinguish statutory, optional, donation, and unverified charges, log complaint responses, and export privacy-redacted printable summaries.',
    load: () => import('../../features/cremationBurialFeeAudit/CremationBurialFeeAudit.jsx'),
  },
];
