export default [
  {
    path: 'cultural-grant-evaluation-award-explorer',
    title: 'Public State Cultural Grant Evaluation Criteria & Award Disclosure Explorer',
    summary:
      'Versioned explorer connecting state and central cultural grant scheme rules, evaluation criteria, application notices, corrigenda, aggregate award disclosures, and RTI/grievance clarification channels — with explicit provenance, last-verified dates, SHA-256 checksums, conflict flags, and zero applicant ranking.',
    load: () => import('../../features/culturalGrantExplorer/CulturalGrantExplorer.jsx'),
  },
];
