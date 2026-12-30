export default [
  {
    path: 'child-protection-referral-directory',
    title: 'Child Protection Service Referral and Case-Safe Follow-Up Directory',
    summary:
      'Jurisdiction-aware workflow across Central, State/UT, District, and Local Body child-protection authorities with official-source provenance, freshness and conflict indicators, safe escalation steps, and Section 74 minor-identity safeguards.',
    load: () =>
      import(
        '../../features/childProtectionReferralDirectory/ChildProtectionReferralDirectory.jsx'
      ),
  },
];
