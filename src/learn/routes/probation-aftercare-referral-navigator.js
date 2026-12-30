export default [
  {
    path: 'probation-aftercare-referral-navigator',
    title: 'Probation & Aftercare Public Service Referral Navigator',
    summary:
      'Accessible directory and guided referral workflow for publicly documented probation, rehabilitation, aftercare, counselling, and reintegration services. Explains eligibility and cross-jurisdiction transfer requirements, protects sensitive details in session-only mode, routes urgent safety concerns to official helplines (112, Tele-MANAS 14416, 1098, 181, 14446), and tracks district coverage and source verification dates.',
    load: () =>
      import(
        '../../features/probationAftercareReferralNavigator/ProbationAftercareReferralNavigator.jsx'
      ),
  },
];
