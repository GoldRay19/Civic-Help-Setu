export default [
  {
    path: 'gratuity-eligibility-calculation-complaint-planner',
    title: 'Gratuity Eligibility, Calculation Inputs and Non-Payment Complaint Planner',
    summary:
      'Explain service-period and wage-input concepts under current Indian law (Code on Social Security, 2020 & Social Security Central Rules, 2026 alongside legacy 1972 cross-references), compute indicative non-binding estimates only when all inputs and rules are supported, and plan Form IV / Form VI (or Form N) claims with deadlines and Competent Authority / NALSA legal-aid links.',
    load: () => import('../../features/gratuityPlanner/GratuityPlanner.jsx'),
  },
];
