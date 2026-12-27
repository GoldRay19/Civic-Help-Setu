export default [
  {
    path: 'scholarship-bank-rejection-correction-navigator',
    title: 'Government Scholarship Bank Rejection & Beneficiary Detail Correction Navigator',
    summary:
      'Distinguish bank validation failures from scholarship eligibility decisions, review jurisdiction-separated official rules with source freshness, prepare safe correction checklists and evidence timelines, and print a privacy-safe summary.',
    load: () =>
      import(
        '../../features/scholarshipBankRejectionNavigator/ScholarshipBankRejectionNavigator.jsx'
      ),
  },
];
