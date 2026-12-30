export default [
  {
    path: 'older-adult-welfare-check-navigator',
    title: 'Older Adult Emergency Welfare Check & Support Referral Navigator',
    summary:
      'Safe, privacy-first public guide to official welfare-check channels, Elderline (14567), emergency response (112), State/UT social welfare office lookup, family/carer guidance, large-text and voice-friendly access, and printable contact cards. Informational only — never collects medical details, publishes personal status, or promises a welfare visit.',
    load: () =>
      import(
        '../../features/olderAdultWelfareCheckNavigator/OlderAdultWelfareCheckNavigator.jsx'
      ),
  },
];
