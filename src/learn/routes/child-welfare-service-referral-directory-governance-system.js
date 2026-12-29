export default [
  {
    path: 'child-welfare-service-referral-directory-governance-system',
    title: 'Child Welfare Service Referral Directory Governance System',
    summary:
      'Accessible multi-role governance workspace for official Indian child welfare referral channels (1098, 112, CWC, DCPU, SJPU, CARA, NCPCR/SCPCR, and NALSA), with source provenance, jurisdiction-specific review cadences, ambiguity holds, version history, separation-of-duties gates, and Section 74 JJ Act privacy safeguards. Informational guidance only — never an official decision or submission.',
    load: () =>
      import('../../features/childWelfareReferralGovernance/ChildWelfareReferralGovernance.jsx'),
  },
];
