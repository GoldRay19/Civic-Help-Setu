export default [
  {
    path: 'mine-rehab-entitlement-navigator',
    title: 'Mine Rehabilitation & Resettlement Entitlement Document Navigator',
    summary:
      'Index public mine-related rehabilitation, resettlement and livelihood restoration documents, map plain-language summaries to exact source clauses and pages, compare approved plan versions across authority transitions, separate verified meeting facts from resident feedback, and prepare printable evidence checklists without collecting personal identity documents.',
    load: () =>
      import(
        '../../features/mineRehabEntitlementNavigator/MineRehabEntitlementNavigator.jsx'
      ),
  },
];
