export default [
  {
    path: 'internship-stipend-evidence-tracker',
    title: 'Student Internship Stipend Delay & Grievance Evidence Tracker',
    summary:
      'Record non-sensitive internship terms, stipend milestones, acknowledgement evidence, and jurisdiction-separated official grievance routes with source freshness flags, amendment history, duplicate detection, and privacy-redacted printable summaries.',
    load: () =>
      import('../../features/internshipStipendTracker/InternshipStipendTracker.jsx'),
  },
];
