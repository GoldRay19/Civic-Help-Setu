export default [
  {
    path: 'higher-education-fee-refund-grievance-pathway',
    title: 'Hostel Scholarship and Fee Reimbursement Grievance Assistant',
    summary:
      'Privacy-safe, source-tracked student workflow for understanding hostel support and scholarship fee reimbursement, preparing a delay or rejection grievance, mapping the responsible institution and authority, and tracking official follow-up. Scheme and academic-year rules must be verified.',
    load: () =>
      import('../../features/higherEduFeeRefundPathway/HigherEduFeeRefundPathway.jsx'),
  },
];
