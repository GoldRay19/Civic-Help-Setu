export default [{
  path: 'public-vaccination-session-missed-appointment-follow-up',
  title: 'Public Vaccination Session Location and Missed Appointment Follow-Up Guide',
  summary: 'A health-information workspace for checking officially published vaccination sessions and preparing a safe follow-up after a missed appointment.',
  load: () => import('../../features/public-vaccination-session-missed-appointment-follow-up/Workspace.jsx'),
}];
