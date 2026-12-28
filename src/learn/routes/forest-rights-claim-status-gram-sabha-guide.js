/**
 * @file forest-rights-claim-status-gram-sabha-guide.js
 * @description Auto-discovered Learn route entry for issue #7319.
 */

export default [
  {
    path: 'forest-rights-claim-status-gram-sabha-guide',
    title: 'Forest Rights Claim Status and Gram Sabha Documentation Guide',
    summary:
      'Independent, jurisdiction-aware guide to Individual, Community, and Community Forest Resource rights claim stages under the Forest Rights Act (2006), Gram Sabha records, Rule 13 evidence preparation, state implementation differences, and rejection review and appeal pathways.',
    load: () =>
      import(
        '../../features/forestRightsClaimGuide/ForestRightsClaimGuide.jsx'
      ),
  },
];
