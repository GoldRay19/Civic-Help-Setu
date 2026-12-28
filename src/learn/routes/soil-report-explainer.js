export default [
  {
    path: 'soil-report-explainer',
    title: 'Government Soil Health Card Report Explainer',
    summary:
      '12 Soil Health Card parameters, unit checks, report-version tracking, OCR correction review and laboratory retest guidance.',
    load: () => import('../../features/nsoc26-3170-soil-report/SoilReportExplainer.jsx'),
  },
];
