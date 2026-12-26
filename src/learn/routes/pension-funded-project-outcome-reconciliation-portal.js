export default [
  {
    path: 'pension-funded-project-outcome-reconciliation-portal',
    title: 'Public Government Pension Funded Project Disclosure & Outcome Reconciliation Portal',
    summary:
      'Explore pension-funded public projects from sanction order and treasury release to milestones, utilization certificates, completion evidence, and outcome claims with provenance, SHA-256 checksums, source-health checks, and editorial review.',
    load: () =>
      import(
        '../../features/pensionFundedProjectPortal/PensionFundedProjectPortal.jsx'
      ),
  },
];
