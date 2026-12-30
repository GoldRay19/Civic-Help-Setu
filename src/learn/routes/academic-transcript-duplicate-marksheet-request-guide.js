export default [
  {
    path: 'academic-transcript-duplicate-marksheet-request-guide',
    title: 'Public University Transcript Request and Academic Record Correction Guide',
    summary:
      'A source-first university-aware workspace for requesting official transcripts, correcting academic-record errors, confirming the issuing authority, preparing supporting documents and following up on delayed requests.',
    load: () =>
      import('../../features/academic-transcript-duplicate-marksheet-request-guide/Workspace.jsx'),
  },
];
