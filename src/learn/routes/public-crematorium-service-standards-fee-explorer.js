export default [
  {
    path: 'public-crematorium-service-standards-fee-explorer',
    title: 'Public Crematorium and Burial Ground Service Standards and Fee Disclosure Explorer',
    summary:
      'Directory of municipal and authorized cremation and burial facilities showing published service hours, approved fee disclosure status, accessibility indicators, grievance contacts, official dated sources, and a privacy-conscious structured checklist for reporting missing facilities, unofficial charges, and maintenance failures. Informational only — does not submit applications or provide live slot status.',
    load: () =>
      import(
        '../../features/publicCrematoriumFeeExplorer/PublicCrematoriumFeeExplorer.jsx'
      ),
  },
];
