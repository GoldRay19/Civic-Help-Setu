/**
 * @file district-public-transport-concession-policy-analyzer.js
 * @description Auto-discovered Learn route entry for Issue #5621.
 */

export default [
  {
    path: 'district-public-transport-concession-policy-analyzer',
    title: 'District Public Transport Concession Policy Change & Passenger Transition Analyzer',
    summary:
      'Compare versioned public transport concession circulars, effective dates, route exclusions, and renewal implications across district authorities — with source ingestion validation, deduplication, staleness and conflict flags, segregated user observations, human editorial review, privacy-by-design controls, and exportable evidence bundles.',
    load: () =>
      import(
        '../../features/districtTransportConcessionPolicyAnalyzer/DistrictTransportConcessionPolicyAnalyzer.jsx'
      ),
  },
];
