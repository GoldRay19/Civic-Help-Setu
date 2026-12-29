export default [
  {
    path: 'cross-state-civic-service-eligibility-rules-engine',
    title: 'Cross-State Civic Service Eligibility Rules & Jurisdiction Engine',
    summary:
      'Reusable jurisdiction-aware rules workflow across National, State/UT, District, Municipal, and Applicant-Category layers with official source provenance, effective dates, conflict detection, document checklists, and follow-up steps. Independent informational guidance only — not affiliated with any government authority.',
    load: () =>
      import(
        '../../features/crossStateEligibilityRulesEngine/CrossStateEligibilityEngine.jsx'
      ),
  },
];
