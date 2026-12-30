/**
 * @file land-mutation-inheritance-appeal-guide-6893.js
 * @description Auto-discovered Learn route entry for Issue #6893:
 * Land Record Mutation, Inheritance and Appeal Workflow Navigator.
 * Standalone route — does not alter App.jsx or existing land-record modules.
 */

export default [
  {
    path: 'land-mutation-inheritance-appeal-guide-6893',
    title: 'Land Record Mutation, Inheritance and Appeal Guide (#6893)',
    summary:
      'Jurisdiction-aware civic navigation guide for land mutation, inheritance, objections, and revenue appeals across central, state, district, and local-body authorities. Includes source-freshness indicators, conflict/gap disclosures, and privacy-minimized local notes. Informational only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/landMutationInheritanceAppealGuide/LandMutationInheritanceAppealGuide.jsx'
      ),
  },
];
