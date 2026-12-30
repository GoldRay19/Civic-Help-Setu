export default [
  {
    path: 'public-drinking-water-test-report-navigator',
    title: 'Public Drinking-Water Quality Test Request & Lab Report Access Navigator',
    summary:
      'Separate pathways for requesting a public drinking-water quality test and obtaining an existing laboratory report, with checklists, plain-language report field meanings, and local authority links.',
    load: () =>
      import(
        '../../features/publicWaterTestReportNavigator/PublicWaterTestReportNavigator.jsx'
      ),
  },
];
