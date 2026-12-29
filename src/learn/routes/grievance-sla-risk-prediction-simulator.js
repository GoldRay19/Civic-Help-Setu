export default [
  {
    path: 'grievance-sla-risk-prediction-simulator',
    title: 'Public grievance SLA risk prediction and escalation simulator',
    summary: 'A policy-grounded review workspace that keeps published service deadlines separate from advisory breach-risk estimates. Explore aggregate workload signals, model provenance, human correction and appeal, idempotent notification retries and documented manual fallback. Risk scores never trigger penalties or automatic statutory escalation.',
    load: () => import('../../features/nsoc26-2767-sla-simulator/GrievanceSlaRiskSimulator.jsx'),
  },
];
