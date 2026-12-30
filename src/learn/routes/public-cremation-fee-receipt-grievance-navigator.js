export default [
  {
    path: 'public-cremation-fee-receipt-grievance-navigator',
    title: 'Public Cremation Service Fee Disclosure & Receipt Grievance Navigator',
    summary:
      'Locate official .gov.in/.nic.in municipal sources for cremation service fee schedules with last-verified dates and unverified-rate safeguards, distinguish statutory vs optional/donation charges, and prepare a privacy-safe complaint note for missing receipts or unexplained charges.',
    load: () =>
      import(
        '../../features/cremationFeeReceiptNavigator/CremationFeeReceiptNavigator.jsx'
      ),
  },
];
