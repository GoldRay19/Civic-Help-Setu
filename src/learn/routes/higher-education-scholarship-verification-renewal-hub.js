export default [
  {
    path: 'higher-education-scholarship-verification-renewal-hub',
    title: 'Higher Education Scholarship Institute Verification & Renewal Hub',
    summary:
      'Integrated, jurisdiction-aware navigator for institute verification, course mapping, renewals, attendance conditions, bank/DBT validation, and rejected or defective applications with scheme-specific branching, official HTTPS source provenance, privacy protections, citizen gap reporting, and a local administrator maintenance console. Independent informational platform — not affiliated with any government authority.',
    load: () =>
      import(
        '../../features/higherEducationScholarshipVerificationRenewalHub/HigherEducationScholarshipHub.jsx'
      ),
  },
];
