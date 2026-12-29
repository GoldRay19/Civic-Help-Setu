export default [
  {
    path: 'child-protection-service-referral',
    title: 'Child Protection Service Referral and Case-Safe Follow-Up Directory',
    summary:
      'Jurisdiction-aware guidance across central, state/UT, district, and local-body child protection authorities (112/1098, CWC, DCPU, SJPU, DM/ADM, SCPCR/NCPCR, CARA, I4C), Mission Vatsalya 2022 & JJ Amendment Act 2021 conflict alerts, source freshness indicators, and case-safe session-only follow-up packets.',
    load: () => import('../../features/childProtectionServiceReferral/Workspace.jsx'),
  },
];
