export default [
  {
    path: 'municipal-budget-ward-works-expenditure-tracking-explorer',
    title: 'Municipal Budget, Ward Works and Expenditure Tracking Explorer',
    summary:
      'Jurisdiction-aware civic guide and privacy-safe local tracker for municipal budgets, ward works, tender-to-expenditure stages, official source freshness, and safe escalation options across central, state, district, and local bodies. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/municipalBudgetWardWorksExplorer/MunicipalBudgetWardWorksExplorer.jsx'
      ),
  },
];
