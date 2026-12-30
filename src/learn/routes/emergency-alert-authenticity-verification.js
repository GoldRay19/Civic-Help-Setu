/**
 * @file emergency-alert-authenticity-verification.js
 * @description Auto-discovered Learn route entry for Issue #8031.
 */

export default [
  {
    path: 'emergency-alert-authenticity-verification',
    title: 'Emergency Public Alert Authenticity & Misinformation Verification Centre',
    summary:
      'Independent public tool to check whether circulating emergency notices match official alerts, inspect issuing authority, source URL, issue time, jurisdiction, and expiry/revision details, block screenshot-only authentication, flag forged links, detect duplicates, track corrections and withdrawals, and log redacted suspicious messages locally.',
    load: () =>
      import(
        '../../features/emergencyAlertAuthenticityVerification/EmergencyAlertAuthenticityCentre.jsx'
      ),
  },
];
