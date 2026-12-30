export default [
  {
    path: 'municipal-property-tax-receipt-correction-navigator',
    title: 'Municipal Property Tax Payment Receipt Correction Navigator',
    summary:
      'Identify the responsible local property-tax authority, decode municipal receipt terminology, prepare redacted offline documents, and draft a payment receipt or account discrepancy request using official government portals.',
    load: () =>
      import(
        '../../features/municipalPropertyTaxReceiptCorrectionNavigator/ReceiptCorrectionNavigator.jsx'
      ),
  },
];
