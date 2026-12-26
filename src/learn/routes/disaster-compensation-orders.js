export default [
  {
    path: 'disaster-compensation-orders',
    title: 'Disaster Compensation Government Order & Category Explorer',
    summary:
      'Compare official central and state disaster relief norms, beneficiary categories, amendments, overlapping assistance rules, and grievance channels across financial years — with source freshness checks, editorial ambiguity flags, and downloadable citations.',
    load: () => import('../../features/disasterOrders/Explorer.jsx'),
  },
];
