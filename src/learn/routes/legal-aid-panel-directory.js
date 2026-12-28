export default [
  {
    path: 'legal-aid-panel-directory',
    title: 'Public District Legal Aid Panel Lawyer Availability & Referral Feedback Directory',
    summary:
      'Verified directory of district legal aid panel lawyer availability, referral procedures, appointment contacts, and feedback routes. Protects applicant privacy; does not rank individual lawyers. All official claims trace to dated primary government or statutory sources. Supports jurisdiction-aware routing, stale contact reporting, and source expiry tracking.',
    load: () => import('../../features/nsoc26-5229-public-district-legal-aid-panel/Directory.jsx'),
  },
];