export default [
  {
    path: 'emergency-public-notice-expiry-cleanup',
    title: 'Emergency Public Notice Expiry & Superseded Alert Cleanup',
    summary:
      'Lifecycle review workspace that classifies public emergency notices as current, expired, withdrawn, superseded, or unverified — refusing to auto-expire without an explicit official source condition and preserving revision history across timezone boundaries.',
    load: () =>
      import(
        '../../features/emergencyNoticeExpiryCleanup/EmergencyNoticeExpiryCleanup.jsx'
      ),
  },
];
