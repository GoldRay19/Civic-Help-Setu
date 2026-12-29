export default [
  {
    path: 'municipal-market-sanitation',
    title: 'Municipal Market Sanitation Transparency Portal',
    summary: 'Explore published inspection guidance, organize sources and prepare private enquiries and follow-up checklists.',
    load: () => import('../../features/municipalMarketSanitation/MarketSanitationWorkspace.jsx'),
  },
];
