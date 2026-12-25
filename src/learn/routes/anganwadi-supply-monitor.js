export default [
  {
    path: 'anganwadi-supply-monitor',
    title: 'Anganwadi service delivery and nutrition supply',
    summary: 'Compare scheduled services, record gaps privately and find state grievance channels.',
    load: () => import('../../features/anganwadiSupply/Navigator.jsx'),
  },
];
