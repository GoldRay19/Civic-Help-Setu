export default [
  {
    path: 'construction-worker-welfare-board-registration-benefit-claim-tracker',
    title: 'Construction Worker Welfare Board Registration and Benefit Claim Tracker',
    summary:
      'Jurisdiction-aware civic guide covering central (MoLE/e-Shram/CPGRAMS), state BOCW Welfare Board, district labour office, and local-body (CSC/ULB/Gram Panchayat) registration, renewal, benefit claim tracking, document preparation, status explanations, source freshness, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/constructionWorkerBenefitClaimTracker/ConstructionWorkerBenefitClaimTracker.jsx'
      ),
  },
];
