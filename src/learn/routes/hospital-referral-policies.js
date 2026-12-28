export default [{
  path: 'hospital-referral-policies',
  title: 'Hospital referrals, waiting lists and transfers',
  summary: 'Read public hospital policies, check transfer paperwork and prepare questions for your next visit.',
  load: () => import('../../features/hospitalReferralPolicies/Directory.jsx'),
}];
