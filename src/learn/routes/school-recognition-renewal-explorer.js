/**
 * @file school-recognition-renewal-explorer.js
 * @description Auto-discovered Learn route entry for Issue #5620.
 */

export default [
  {
    path: 'school-recognition-renewal-explorer',
    title: 'Public Government School Recognition Renewal & Inspection Record Version Explorer',
    summary:
      'Versioned school recognition explorer linking recognition orders, renewal conditions, inspection summaries, and official status changes with strict jurisdiction matching, stale/conflict/missing-update alerts, source ingestion validation, separate user observations, human editorial review, and sanitized evidence bundle exports.',
    load: () =>
      import(
        '../../features/schoolRecognitionExplorer/SchoolRecognitionExplorer.jsx'
      ),
  },
];
