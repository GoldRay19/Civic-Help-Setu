export default [{
  path: 'municipal-accessibility-retrofit',
  title: 'Municipal building accessibility retrofit tracker',
  summary: 'Trace published budgets, tenders and completion evidence, compare dated records and prepare corrections.',
  load: () => import('../../features/municipalAccessibilityRetrofit/RetrofitTracker.jsx'),
}];
