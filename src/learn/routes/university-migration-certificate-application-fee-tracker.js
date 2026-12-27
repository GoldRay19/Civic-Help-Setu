export default [{
  path: 'university-migration-certificate-application-fee-tracker',
  title: 'University Migration Certificate Application and Fee Receipt Tracker',
  summary: 'A university-aware workspace for preparing migration certificate requests, checking required records and tracking fee-receipt and dispatch follow-up.',
  load: () => import('../../features/university-migration-certificate-application-fee-tracker/Workspace.jsx'),
}];
