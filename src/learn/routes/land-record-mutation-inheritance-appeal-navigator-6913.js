/**
 * @file land-record-mutation-inheritance-appeal-navigator-6913.js
 * @description Auto-discovered Learn route entry for Issue #6913:
 * Land Record Mutation, Inheritance and Appeal Workflow Navigator.
 * Isolated route — does not modify App.jsx or existing land-record modules.
 */

export default [
  {
    path: 'land-record-mutation-inheritance-appeal-navigator-6913',
    title: 'Land Record Mutation, Inheritance and Appeal Workflow Navigator (#6913)',
    summary:
      'Jurisdiction-aware guided workflow for land mutation, inheritance, objections, and revenue appeals across central, state, district, and local-body tiers. Shows authority, official source URL, verification date, geography, rule version, conflicts, and privacy-minimized local notes. Information aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/landRecordMutationInheritanceAppeal6913/LandRecordMutationNavigator6913.jsx'
      ),
  },
];
