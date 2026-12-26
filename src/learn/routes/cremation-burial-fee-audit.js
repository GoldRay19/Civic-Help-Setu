export default [
  {
    path: 'cremation-burial-fee-audit',
    title: 'Public cremation & burial fee receipt audit and refund organizer',
    summary:
      'Organize cremation and burial receipt comparisons by authority, facility class, and service date, distinguish statutory, optional, donation, and unverified charges, log complaint responses, and export privacy-redacted summaries. Built-in fee and contact examples are synthetic and unverified; confirm them against current, facility-specific official publications.',
    load: () => import('../../features/cremationBurialFeeAudit/CremationBurialFeeAudit.jsx'),
  },
];
