export default [
  {
    path: 'cremation-emissions-compliance-guide',
    title: '[NSOC26][level3][feature] Public cremation emissions compliance and complaint information guide',
    summary: 'Explain how to find publicly disclosed environmental permissions, emissions information and inspection records for cremation facilities, and how to route factual complaints.',
    load: () => import('../../features/cremation-emissions-compliance-guide/CremationEmissionsGuide.jsx'),
  },
];
