/**
 * @file forest-produce-transit-pass-community-rights-guide.js
 * @description Auto-discovered Learn route entry for issue #6452.
 */

export default [
  {
    path: 'forest-produce-transit-pass-community-rights-guide',
    title: 'Public Forest Produce Transit Pass and Community Collection Rights Guide',
    summary:
      'Independent, jurisdiction-aware guide to forest produce collection permissions, NTPS and Gram Sabha transit passes, FRA Section 3(1)(c) and PESA community rights, document checklists, authorized office routing, and dated official sources without submitting applications.',
    load: () =>
      import(
        '../../features/forestProduceTransitGuide/ForestProduceTransitGuide.jsx'
      ),
  },
];
