/**
 * @file land-records-mutation-revenue-appeal-workflow.js
 * @description Auto-discovered Learn route entry for Issue #7275:
 * Land Records Mutation and Revenue Appeal Workflow.
 */

export default [
  {
    path: 'land-records-mutation-revenue-appeal-workflow',
    title: 'Land Records Mutation and Revenue Appeal Workflow',
    summary:
      'State-aware, source-linked citizen guide for land mutation after inheritance, sale, or partition — covering record retrieval, terminology, authority hierarchy, document dependencies, objection windows, hearing preparation, revenue appeals, and the distinction between fiscal mutation and legal title adjudication. Informational only — not a government portal.',
    load: () =>
      import(
        '../../features/landRecordsMutationRevenueAppealWorkflow/LandRecordsMutationRevenueAppealWorkflow.jsx'
      ),
  },
];
