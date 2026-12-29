export default [
  {
    path: 'district-one-stop-centre',
    title: 'District One Stop Centre Service Referral and Case Follow-Up Information Hub',
    summary: 'Find local support, ask about an existing referral or get help when a service is unavailable. No case details needed.',
    load: () => import('../../features/oneStopCentre/OneStopCentreHub.jsx'),
  },
];
