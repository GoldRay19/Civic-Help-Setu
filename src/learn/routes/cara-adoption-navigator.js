export default [
  {
    path: 'cara-adoption-navigator',
    title: 'CARA Adoption Eligibility, Referral and Post-Adoption Follow-Up Navigator',
    summary:
      'Official CARA pathway guide, eligibility references, agency safeguards, child privacy and post-adoption follow-up preparation.',
    load: () => import('../../features/nsoc26-3295-cara-adoption/CARAAdoptionNavigator.jsx'),
  },
];
