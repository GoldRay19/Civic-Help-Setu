export default [
  {
    path: 'civic-service-content-ownership-publishing-workflow',
    title: 'Civic Service Content Ownership & Multi-Review Publishing Workflow',
    summary:
      'Governance workspace for civic service content ownership, role-based separation of duties, official-source provenance, jurisdiction-specific review cadences, ambiguity holds, immutable version history, and privacy-by-design publishing checks. Informational guidance only — never an official decision or submission.',
    load: () =>
      import(
        '../../features/civicContentOwnershipWorkflow/CivicContentOwnershipWorkflow.jsx'
      ),
  },
];
