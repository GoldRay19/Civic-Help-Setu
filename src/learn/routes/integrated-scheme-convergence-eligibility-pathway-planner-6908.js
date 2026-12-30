/**
 * @file integrated-scheme-convergence-eligibility-pathway-planner-6908.js
 * @description Auto-discovered Learn route entry for Issue #6908.
 */

export default [
  {
    path: 'integrated-scheme-convergence-eligibility-pathway-planner-6908',
    title: 'Integrated Government Scheme Convergence and Eligibility Pathway Planner',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body welfare schemes. Maps authority routing, pairwise convergence and non-duplication rules (silence treated as UNKNOWN), recommended sequencing, de-duplicated document checklists, plain-language status explanations, safe escalation, source freshness indicators, and privacy-minimized local controls. Not a government service, legal determination, or eligibility guarantee.',
    load: () =>
      import(
        '../../features/schemeConvergencePathwayPlanner6908/SchemeConvergencePathwayPlanner6908.jsx'
      ),
  },
];

