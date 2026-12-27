export default [{
  path: 'municipal-drain-cleaning-schedule-missed-service-complaint',
  title: 'Municipal Drain Cleaning Schedule and Missed-Service Complaint Guide',
  summary: 'A ward-aware workspace for checking published drain-cleaning schedules and preparing factual missed-service or recurring-blockage complaints.',
  load: () => import('../../features/municipal-drain-cleaning-schedule-missed-service-complaint/Workspace.jsx'),
}];
