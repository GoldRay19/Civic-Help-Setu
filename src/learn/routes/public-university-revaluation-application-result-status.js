export default [{
  path: 'public-university-revaluation-application-result-status',
  title: 'Public University Revaluation Application and Result Status Checklist',
  summary: 'A university-aware checklist for revaluation eligibility windows, answer-script access where offered, fee payment and result tracking.',
  load: () => import('../../features/public-university-revaluation-application-result-status/Workspace.jsx'),
}];
