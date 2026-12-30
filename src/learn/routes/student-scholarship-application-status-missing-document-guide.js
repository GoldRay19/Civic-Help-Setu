export default [
  {
    path: 'student-scholarship-application-status-missing-document-guide',
    title: 'Student Scholarship Application Status & Missing-Document Guide',
    summary:
      'Plain-language guide to scholarship application stages, commonly requested supporting documents, state-specific official sources, deadline notices, and correction or grievance channels.',
    load: () =>
      import(
        '../../features/student-scholarship-application-status-missing-document-guide/StudentScholarshipStatusGuide.jsx'
      ),
  },
];
