export default [
  {
    path: 'public-auction-deposit-refund-explainer',
    title: "Public Auction Notice Deposit, Bidder Refund and Forfeiture Rule Explainer",
    summary: "Understand public-auction notice terms for bid security, deposits, refunds, deadlines and forfeiture without receiving bid-strategy or legal advice.",
    load: () => import('../../features/publicAuctionDepositRefund/PublicAuctionDepositRefundWorkspace.jsx'),
  },
];
