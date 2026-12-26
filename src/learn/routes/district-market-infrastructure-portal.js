export default [
  {
    path: 'district-market-infrastructure-portal',
    title: 'Public District Agricultural Market Infrastructure Grant & Completion Verification Portal',
    summary:
      'Project lifecycle portal connecting grant orders, tender documents, work milestones, completion records, and official facility opening notices — keeping funding stages and completion evidence distinct, flagging stale/conflicting/unavailable records, and separating official data from derived analytics and public corrections.',
    load: () => import('../../features/districtMarketInfrastructurePortal/MarketInfrastructurePortal.jsx'),
  },
];
