export default [
  {
    path: 'environmental-consent-hearing-explorer',
    title: 'Environmental consent hearing document comparison explorer',
    summary:
      'Compare linked hearing notices, submissions, consent orders, and compliance reports across versions with provenance, OCR uncertainty labels, reordered-page tracking, an issue register, and missing annexure/link checks.',
    load: () => import('../../features/environmentalConsentExplorer/ConsentHearingExplorer.jsx'),
  },
];
