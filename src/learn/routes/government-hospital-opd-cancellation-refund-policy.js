export default [{
  path: 'government-hospital-opd-cancellation-refund-policy',
  title: 'Government Hospital OPD Appointment Cancellation and Refund Policy Guide',
  summary: 'A facility-aware workspace for checking official OPD cancellation, rescheduling and published refund procedures.',
  load: () => import('../../features/government-hospital-opd-cancellation-refund-policy/Workspace.jsx'),
}];
