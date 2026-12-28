export default [
  {
    path: 'government-college-anti-ragging-navigator',
    title: 'Public Government College Anti-Ragging Complaint Process & Support Navigator',
    summary:
      'Confidential, safety-first navigator explaining verified official anti-ragging channels, confidentiality rules, support referrals, and local checklist preparation.',
    load: () =>
      import(
        '../../features/nsoc26-5235-government-college-anti-ragging-navigator/AntiRaggingNavigator.jsx'
      ),
  },
];
