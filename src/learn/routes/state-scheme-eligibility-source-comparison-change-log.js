export default [
  {
    path: 'state-scheme-eligibility-source-comparison-change-log',
    title: 'State Scheme Eligibility Source Comparison & Change Log',
    summary:
      'Compare official eligibility criteria across selected state schemes with .gov.in source links, revision history, conflict warnings, missing-source handling, and plain-language review steps. Informational only — never decides or guarantees eligibility.',
    load: () =>
      import(
        '../../features/stateSchemeSourceComparison/StateSchemeSourceComparison.jsx'
      ),
  },
];
