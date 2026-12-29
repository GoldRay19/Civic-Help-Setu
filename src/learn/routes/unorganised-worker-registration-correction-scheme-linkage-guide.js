export default [
  {
    path: 'unorganised-worker-registration-correction-scheme-linkage-guide',
    title: 'Unorganised Worker Registration Correction and Scheme Linkage Guide',
    summary:
      'Jurisdiction-aware civic guide covering central (e-Shram/UIDAI), state welfare board, district labour office, and local-body (CSC/ULB/Gram Panchayat) correction channels, document preparation, status explanations, scheme linkage rules, source freshness, and safe escalation. Information and navigation aid only — not a government service or legal determination.',
    load: () =>
      import(
        '../../features/unorganisedWorkerSchemeLinkageGuide/UnorganisedWorkerSchemeLinkageGuide.jsx'
      ),
  },
];
