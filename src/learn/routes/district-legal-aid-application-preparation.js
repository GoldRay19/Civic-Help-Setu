export default [
  {
    path: 'district-legal-aid-application-preparation',
    title: 'District Legal Aid Eligibility and Application Preparation Guide',
    summary:
      'Prepare for a legal-aid enquiry with jurisdiction-aware eligibility guidance, document readiness, official source checks, accessible referral routes and privacy safeguards. This guide does not provide legal representation or decide eligibility.',
    load: () =>
      import('../../features/publicLegalAidTracker/PublicLegalAidTracker.jsx'),
  },
];
