export default [{
  path: 'municipal-document-checklists',
  title: 'Municipal document checklists by application type',
  summary: 'Find application documents, accepted formats and expiry notes. Check the municipal source or flag a correction.',
  load: () => import('../../features/municipalChecklists/Directory.jsx'),
}];
