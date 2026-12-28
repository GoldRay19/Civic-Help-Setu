export default [
  {
    path: 'civic-grievance-redaction-assistant',
    title: 'Civic Grievance Redaction Assistant',
    summary:
      'Privacy-first public-record redaction, source provenance, human review, correction tracking and publication-readiness checks.',
    load: () => import('../../features/nsoc26-2800-grievance-redaction/CivicGrievanceRedactionAssistant.jsx'),
  },
];
