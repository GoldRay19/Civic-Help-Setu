/**
 * @file land-record-mutation-inheritance-appeal-workflow-navigator.js
 * @description Auto-discovered Learn route entry for Issue #6873.
 */

export default [
  {
    path: 'land-record-mutation-inheritance-appeal-workflow-navigator',
    title: 'Land Record Mutation, Inheritance and Appeal Workflow Navigator',
    summary:
      'Independent, jurisdiction-aware civic workflow across central, state, district, and local-body land-record authorities with official-source freshness and conflict indicators, tailored document preparation, appeal ladders, and privacy-minimized local notes. Not a government service or legal determination.',
    load: () =>
      import(
        '../../features/landRecordMutationWorkflowNavigator/LandRecordMutationWorkflowNavigator.jsx'
      ),
  },
];
