export default [{
  path: 'soil-testing-report-explainer',
  title: 'Government Soil-Testing Report Explainer',
  summary: 'Understand common soil report fields and units, preserve laboratory values and keep manual transcription corrections with version history.',
  load: () => import('../../features/nsoc26-3170-soil-report/SoilReportExplainer.jsx'),
}];
