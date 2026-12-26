export default [
  {
    path: 'crematorium-cemetery-environmental-compliance-directory',
    title: 'Crematorium & Cemetery Environmental Compliance Notice Directory',
    summary:
      'Index published environmental compliance notices, permissions, revisions, inspection dates (only when published by an authorized body), authority enquiry routes, neutral grievance steps, multilingual term summaries, missing-document report drafts, and printable source references — distinct from general facility discovery.',
    load: () =>
      import(
        '../../features/crematoriumComplianceDirectory/CrematoriumComplianceDirectory.jsx'
      ),
  },
];
