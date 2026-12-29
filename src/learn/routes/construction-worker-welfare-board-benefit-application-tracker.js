export default [
  {
    path: 'construction-worker-welfare-board-benefit-application-tracker',
    title: 'Construction Worker Welfare Board Benefit Application Tracker',
    summary:
      'Accessible, board-aware navigator for BOCW registration, renewal, education assistance, maternity support, pension, and accident-benefit claims with contribution checks, document matrices, local stage tracking, appeal paths, and official source review dates. Informational only — not a government service.',
    load: () =>
      import(
        '../../features/constructionWorkerBenefitApplicationTracker/ConstructionWorkerBenefitApplicationTracker.jsx'
      ),
  },
];
