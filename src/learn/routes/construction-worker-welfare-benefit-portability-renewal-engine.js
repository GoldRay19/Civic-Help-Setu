export default [
  {
    path: 'construction-worker-welfare-benefit-portability-renewal-engine',
    title: 'Construction Worker Welfare Benefit Portability & Renewal Engine',
    summary:
      'Governed multi-component planning engine for BOCW board renewals, inter-state benefit portability, role-based workflow transitions, jurisdiction configuration, version history, reviewer ambiguity triage, official-source provenance, and privacy-by-design. Informational guidance only — not an official government submission or decision.',
    load: () =>
      import(
        '../../features/constructionWorkerPortabilityRenewalEngine/ConstructionWorkerPortabilityRenewalEngine.jsx'
      ),
  },
];
