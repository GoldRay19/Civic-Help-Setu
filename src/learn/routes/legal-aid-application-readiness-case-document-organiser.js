export default [
  {
    path: 'legal-aid-application-readiness-case-document-organiser',
    title: 'Legal Aid Application Readiness & Case Document Organiser',
    summary:
      'Accessible 7-stage preparation workflow for legal aid readiness under the Legal Services Authorities Act, 1987: metadata-only case document organiser (no uploads or credentials), jurisdiction-specific source provenance, version history, and role-guarded reviewer ambiguity triage. Informational guidance only — not an official decision or submission.',
    load: () =>
      import(
        '../../features/legalAidApplicationOrganiser/LegalAidApplicationOrganiser.jsx'
      ),
  },
];
