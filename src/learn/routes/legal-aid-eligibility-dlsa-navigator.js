export default [
  {
    path: 'legal-aid-eligibility-dlsa-navigator',
    title: 'Legal Aid Eligibility & DLSA/SLSA Navigator',
    summary:
      'Jurisdiction-aware guide for identifying Section 12 legal aid eligibility categories, routing to the right DLSA/SLSA/TLSC/SCLSC/HCLSC office, checking official sources and freshness, preparing documents, tracking local application progress, and maintaining verified directory drafts. Independent informational guide only — not a government portal or live LSAMS tracker.',
    load: () =>
      import(
        '../../features/legalAidDlsaNavigator/LegalAidDlsaNavigator.jsx'
      ),
  },
];
