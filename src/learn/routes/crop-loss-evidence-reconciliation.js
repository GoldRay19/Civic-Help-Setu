export default [{
  path: 'crop-loss-evidence-reconciliation',
  title: 'District crop-loss assessment and claim evidence reconciliation',
  summary: 'Compare private evidence with assessment records and find official insurance or relief references.',
  load: () => import('../../features/cropLossEvidenceReconciliation/Workspace.jsx'),
}];
