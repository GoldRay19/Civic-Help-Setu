export default [{
  path: 'government-hospital-patient-referral-transfer',
  title: 'Government hospital patient referral and transfer checklist',
  summary: 'Source-first checklist and preparation workspace.',
  load: () => import('../../features/government-hospital-patient-referral-transfer/Workspace.jsx'),
}];
