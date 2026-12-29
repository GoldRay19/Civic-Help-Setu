/**
 * @file agricultural-input-subsidy-dependency-planner.js
 * @description Auto-discovered Learn route entry for Issue #7490.
 */

export default [
  {
    path: 'agricultural-input-subsidy-dependency-planner',
    title: 'Agricultural Input Subsidy Application and Grievance Dependency Planner',
    summary:
      'Independent, jurisdiction-aware dependency planner for tracing agricultural input subsidy prerequisites (Farmer ID, land records, NPCI/DBT, PoS invoices, inspections, PFMS), authority escalation tiers, official source freshness and review states, and separate unverified community reports. Not a government portal; no live filing or approval verification.',
    load: () =>
      import(
        '../../features/agriculturalInputSubsidyDependencyPlanner/AgriculturalInputSubsidyDependencyPlanner.jsx'
      ),
  },
];
