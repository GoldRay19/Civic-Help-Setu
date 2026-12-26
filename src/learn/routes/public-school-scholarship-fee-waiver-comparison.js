export default [
  {
    path: 'public-school-scholarship-fee-waiver-comparison',
    title: 'Public School Scholarship & Fee Waiver Rule Comparison',
    summary:
      'Compare official scholarship, fee waiver, concession, and RTE free-education disclosures across education boards with jurisdiction-specific versioning, staleness and conflict flags, strict official vs observation vs private-note separation, printable checklists, and correction reporting — without replacing the responsible authority.',
    load: () =>
      import(
        '../../features/publicSchoolScholarshipFeeWaiver/ScholarshipFeeWaiverComparison.jsx'
      ),
  },
];
