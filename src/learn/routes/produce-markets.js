export default [
  {
    path: 'produce-markets',
    title: 'Produce market arrivals, auctions and payments',
    summary:
      'Compare dated cardamom prices and prepare your settlement records.',
    load: () => import('../../features/produceMarkets/Explorer.jsx'),
  },
];
