export default [
  {
    path: 'public-authority-records-request-disclosure-catalogue',
    title: 'Public Authority Records Request and Disclosure Catalogue',
    summary:
      'Governance-backed, jurisdiction-aware catalogue for public authority proactive disclosures (RTI Act Section 4), records requests (Section 6), certified extracts, authority relationships, source provenance, ambiguity review, version history, and privacy-safe request preparation. Informational guidance only — not an official filing portal or government decision.',
    load: () =>
      import(
        '../../features/publicAuthorityRecordsCatalogue/PublicAuthorityRecordsCatalogue.jsx'
      ),
  },
];
