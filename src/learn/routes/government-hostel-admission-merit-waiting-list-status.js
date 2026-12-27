export default [{
  path: 'government-hostel-admission-merit-waiting-list-status',
  title: 'Government Hostel Admission Merit List and Waiting List Status Guide',
  summary: 'A student-facing guide to hostel eligibility, published merit lists, waiting-list movement and document-verification follow-up.',
  load: () => import('../../features/government-hostel-admission-merit-waiting-list-status/Workspace.jsx'),
}];
