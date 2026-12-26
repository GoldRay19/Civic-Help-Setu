export default [
  {
    path: 'dlsa-panel-mediation-directory',
    title: 'DLSA Panel Lawyer & Mediation Service Directory',
    summary:
      'Verified directory of District Legal Services Authorities (DLSAs), anonymized panel roster version history, mediation camp schedules and venue changes, Section 12 eligibility rules, official channels, plain-language glossary, and printable non-sensitive preparation sheets.',
    load: () => import('../../features/dlsaDirectory/Directory.jsx'),
  },
];
