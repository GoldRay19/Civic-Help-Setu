export default [
  {
    path: 'public-procurement-contract-award-transparency-tool',
    title: 'Public Procurement Contract Award Transparency and Citizen Query Tool',
    summary:
      'Jurisdiction-aware civic guide and privacy-safe local query tool for public procurement contract awards, official source freshness, document preparation, and safe escalation across central, state, district, and local bodies. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/publicProcurementAwardTool/PublicProcurementAwardTool.jsx'
      ),
  },
];
