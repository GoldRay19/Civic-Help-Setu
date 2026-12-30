export default [
  {
    path: 'municipal-drain-work-order-transparency',
    title: 'Municipal drain maintenance work-order transparency explorer',
    summary: 'Organise public drain maintenance notices, work-order references, contractor disclosures and evidence-based follow-up without inventing civic records.',
    load: () => import('../../features/municipal-drain-work-order-transparency/DrainWorkOrderWorkspace.jsx'),
  },
];
