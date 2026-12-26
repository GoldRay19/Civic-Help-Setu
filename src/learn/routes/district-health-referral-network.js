export default [
  {
    path: 'district-health-referral-network',
    title: 'District Government Health Programme Referral & Diagnostic Network Directory',
    summary:
      'Explore published public health facility roles, official referral routes, diagnostic service availability, patient grievance channels, source provenance, and freshness status — informational process reference only, with no triage, diagnosis, or personal health data.',
    load: () =>
      import('../../features/districtHealthReferralNetwork/DistrictHealthReferralNetwork.jsx'),
  },
];
