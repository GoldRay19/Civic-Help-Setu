export default [
  {
    path: 'public-health-emergency-service-referral-guide',
    title: 'Public Health Emergency Essential Service Referral Guide',
    summary:
      'Official-source public-service navigator for government information channels, essential supply assistance, public facility referrals, and social welfare support with jurisdiction-mismatch checks, archived-vs-current labeling, and printable offline contacts. Does not diagnose or collect symptoms.',
    load: () =>
      import(
        '../../features/publicHealthEmergencyReferralGuide/PublicHealthEmergencyReferralGuide.jsx'
      ),
  },
];
