export default [
  {
    path: 'ecommerce-evidence-builder',
    title: 'E-commerce refund, replacement and chargeback evidence builder',
    summary:
      'Organise parcels, payment credits and support conversations into a private evidence index.',
    load: () => import('../../features/ecommerceReturns/EvidenceBuilder.jsx'),
  },
];
