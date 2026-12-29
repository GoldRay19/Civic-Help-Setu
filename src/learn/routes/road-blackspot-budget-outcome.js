export default [{
  path: 'road-blackspot-budget-outcome', title: 'Road blackspot budget and outcome monitor',
  summary: 'Compare published estimates and outcome records, check sources and prepare a private follow-up checklist.',
  load: () => import('../../features/roadBlackspotBudget/Dashboard.jsx'),
}];
