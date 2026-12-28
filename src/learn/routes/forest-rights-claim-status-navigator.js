/**
 * @file forest-rights-claim-status-navigator.js
 * @description Auto-discovered Learn route entry for issue #6954.
 */

export default [
  {
    path: 'forest-rights-claim-status-navigator',
    title: 'Forest Rights Claim Status and Gram Sabha Documentation Navigator',
    summary:
      'Jurisdiction-aware civic guide covering central, state, district, and local-body Forest Rights Act (2006) pathways, Gram Sabha documentation preparation, claim status explanations, source freshness and data-quality flags, privacy-safe drafts, correction reports, and safe escalation options.',
    load: () =>
      import(
        '../../features/forestRightsClaimStatusNavigator/ForestRightsClaimStatusNavigator.jsx'
      ),
  },
];
