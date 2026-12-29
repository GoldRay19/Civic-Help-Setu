export default [
  {
    path: 'university-exam-revaluation-grievance-workflow',
    title: 'University Examination Result Revaluation & Grievance Workflow',
    summary:
      'Configurable, jurisdiction-aware guide for revaluation, scrutiny, answer-script access, result correction, and university grievance escalation with institution-specific calendars, official HTTPS fee/portal sources, privacy redaction, citizen gap reporting, and local administrator maintenance. Independent informational platform — not affiliated with any university or government authority.',
    load: () =>
      import(
        '../../features/universityExamRevaluationGrievanceWorkflow/UniversityExamRevaluationWorkflow.jsx'
      ),
  },
];
