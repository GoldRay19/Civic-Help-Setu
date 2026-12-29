export default [
  {
    path: 'government-recruitment-exam-accessibility-accommodation-workflow',
    title: 'Government Recruitment Exam Accessibility Accommodation Workflow',
    summary:
      'Privacy-safe governance workflow for preparing non-medical government recruitment exam accessibility accommodations (scribe/reader, compensatory time, accessible formats, assistive tech, seating). Tracks workflow stages, Central/State jurisdiction configuration, official-source provenance and freshness dates, reviewer ambiguity holds with separation of duties, immutable version history, and clear separation between informational guidance and official decisions.',
    load: () =>
      import(
        '../../features/govtExamAccommodationWorkflow/GovtExamAccommodationWorkflow.jsx'
      ),
  },
];
