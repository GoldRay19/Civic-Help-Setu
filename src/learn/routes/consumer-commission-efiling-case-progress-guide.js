export default [
  {
    path: 'consumer-commission-efiling-case-progress-guide',
    title: 'Consumer Commission E-Filing & Case Progress Guide',
    summary:
      'Jurisdiction-aware guide for identifying the right Consumer Commission (2021 Rules & Section 34(2)), Rule 7 filing fees, evidence preparation, e-Jagriti e-filing steps, statutory notice and appeal timelines, and case-progress decoding. Independent informational guide only — not a government portal or live status tracker.',
    load: () =>
      import(
        '../../features/consumerCommissionEFilingGuide/ConsumerCommissionEFilingGuide.jsx'
      ),
  },
];
