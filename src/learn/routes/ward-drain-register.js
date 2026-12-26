export default [
  {
    path: 'ward-drain-register',
    title: 'Ward drain inspection and pre-monsoon desilting register',
    summary: 'Compare mapped Mumbai drain stretches, planned work, inspections and resident observations. Download unresolved items by ward.',
    load: () => import('../../features/drainageCatchmentDesilting/register/DrainRegister.jsx'),
  },
];
