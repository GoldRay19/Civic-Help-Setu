export default [
  {
    path: 'emergency-notice-translation-review',
    title: 'Emergency Notice Translation & Plain-Language Review Workspace',
    summary:
      'Review and translate official emergency advisories into local languages and plain language while preserving authority, affected area, issue time, expiry, and critical warnings. Machine drafts require human review and never replace the authoritative notice.',
    load: () =>
      import(
        '../../features/emergencyNoticeTranslationReview/EmergencyNoticeTranslationReview.jsx'
      ),
  },
];
