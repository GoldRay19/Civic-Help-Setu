export default [
  {
    path: 'lok-adalat-settlement-readiness-post-award-guide',
    title: 'Lok Adalat Settlement Readiness and Post-Award Record Guide',
    summary:
      'Jurisdiction-aware civic workflow for central (NALSA), state (SLSA), district (DLSA/Permanent Lok Adalat), and local (TLSC) Lok Adalat readiness, document checklists, post-award record tracking (certified copy, court-fee refund, Order XXI execution), source freshness, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/lokAdalatSettlementGuide/LokAdalatSettlementGuide.jsx'
      ),
  },
];
