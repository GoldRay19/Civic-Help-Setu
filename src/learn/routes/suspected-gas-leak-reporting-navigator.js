/**
 * @file suspected-gas-leak-reporting-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8034.
 */

export default [
  {
    path: 'suspected-gas-leak-reporting-navigator',
    title: 'Suspected Gas Leak Public Reporting & Emergency Authority Navigator',
    summary:
      'Independent, jurisdiction-aware public workflow for reporting a suspected gas leak, finding verified emergency and authorized utility channels, separating emergencies from routine billing complaints, printing a low-bandwidth offline emergency card, and preparing post-incident follow-up. Does not include technical repair, inspection, or leak-testing instructions.',
    load: () =>
      import(
        '../../features/suspectedGasLeakReportingNavigator/SuspectedGasLeakReportingNavigator.jsx'
      ),
  },
];
