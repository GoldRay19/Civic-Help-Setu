export default [
  {
    path: 'open-data-dataset-quality-tracker',
    title: 'Government Open Data Dataset Quality Issue & Correction Request Tracker',
    summary:
      'Select verified government open data catalogue entries, validate CSV/text samples for personal data and schema drift, group duplicate issues by version and signature, generate source-linked correction requests, track user-entered dates without claiming agency status, and review reports in a local editorial queue.',
    load: () =>
      import('../../features/openDataQualityTracker/OpenDataQualityTracker.jsx'),
  },
];
