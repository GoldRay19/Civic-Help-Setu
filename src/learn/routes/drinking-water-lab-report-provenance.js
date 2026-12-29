export default [{
  path: 'drinking-water-lab-report-provenance',
  title: 'Drinking-water laboratory report provenance and ward coverage',
  summary: 'Explore official water-report sources, sample context and coverage gaps without treating missing results as safe.',
  load: () => import('../../features/waterQualityReportExplorer/Workspace.jsx'),
}];
