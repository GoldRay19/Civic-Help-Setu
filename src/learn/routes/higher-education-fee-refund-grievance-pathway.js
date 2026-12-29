export default [
  {
    path: 'higher-education-fee-refund-grievance-pathway',
    title: 'Higher Education Fee Refund & Institutional Grievance Pathway',
    summary:
      'Privacy-safe, source-tracked citizen workflow for navigating higher-education fee refunds, admission withdrawals, caution deposits, withheld original certificates, scholarship clawback disputes, and SGRC/Ombudsperson/regulator escalations. Includes authority mapping, UGC/AICTE/state jurisdiction variation, official-source freshness tracking, separation-of-duties ambiguity holds, and strict separation between official guidance and unverified community reports.',
    load: () =>
      import(
        '../../features/higherEduFeeRefundPathway/HigherEduFeeRefundPathway.jsx'
      ),
  },
];
