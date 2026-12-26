export default [
  {
    path: 'water-interruption-ward-restoration',
    title: 'Public water supply interruption notice & ward restoration accountability dashboard',
    summary:
      'Track jurisdiction-specific water interruption disclosures, verify official .gov.in source dates, flag stale or conflicting notices, separate official records from unverified observations and private notes, and export redacted follow-up checklists.',
    load: () =>
      import('../../features/5452-water-interruption-ward-restoration/Dashboard.jsx'),
  },
];
