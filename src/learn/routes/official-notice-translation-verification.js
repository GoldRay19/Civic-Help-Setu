export default [
  {
    path: 'official-notice-translation-verification',
    title: 'Official Notice Translation & Plain-Language Verification Workflow',
    summary:
      'Editorial civic workflow to convert complex government notices into accessible English and Hindi summaries with official source links, bilingual review, version history, original-notice precedence, and transparent data-quality flags. Independent informational tool — not a government portal or legal advice.',
    load: () =>
      import(
        '../../features/officialNoticeTranslationVerification/OfficialNoticeTranslationVerification.jsx'
      ),
  },
];
