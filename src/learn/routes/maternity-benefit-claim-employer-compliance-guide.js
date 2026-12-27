export default [
  {
    path: 'maternity-benefit-claim-employer-compliance-guide',
    title: 'Maternity Benefit Claim and Employer-Compliance Preparation Guide',
    summary:
      'Separate coverage across Code on Social Security Chapter VI / MB Act, ESIC, CCS Leave Rules, and public schemes; distinguish maternity claims from POSH sexual-harassment redressal; flag 2022–2026 rule changes; and prepare a private checklist and employer-request template without making a final legal eligibility determination.',
    load: () => import('../../features/maternityBenefitGuide/MaternityBenefitGuide.jsx'),
  },
];
