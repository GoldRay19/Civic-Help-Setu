export default [
  {
    path: 'emergency-donation-relief-fund-verification',
    title: 'Emergency Donation and Relief Fund Legitimacy Verification Navigator',
    summary:
      'Public guide to verify government relief funds and recognised donation channels, inspect lookalike links and changed payment details, avoid forwarded payment requests, and prepare suspected-impersonation reports without collecting payment credentials.',
    load: () =>
      import(
        '../../features/emergencyDonationVerification/EmergencyDonationVerificationNavigator.jsx'
      ),
  },
];
