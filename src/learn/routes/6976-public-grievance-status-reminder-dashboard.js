export default [{
  path: 'public-grievance-status-reminder-dashboard',
  title: 'Public Grievance Status Lookup and Reminder Dashboard',
  summary: 'Keep a private record of grievance reference details, manually checked status updates and follow-up reminders without exposing case information or pretending to query a government system.',
  load: () => import('../../features/6976-public-grievance-status-reminder-dashboard/Workspace.jsx'),
}];