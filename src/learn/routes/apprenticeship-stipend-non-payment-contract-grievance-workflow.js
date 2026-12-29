export default [
  {
    path: 'apprenticeship-stipend-non-payment-contract-grievance-workflow',
    title: 'Apprenticeship Stipend Non-Payment and Contract Grievance Workflow',
    summary:
      'Jurisdiction-aware guided workflow covering central, state, district, and local-body authorities for apprenticeship stipend non-payment, delayed or underpaid stipends, unauthorized deductions, DBT gaps, contract mismatches, premature termination, and workplace grievances. Shows official links, source freshness, rule versions, document checklists, process stages, status explanations, and safe escalation options with strict data minimization. Information and navigation aid only — not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/apprenticeshipStipendContractGrievance/ApprenticeshipStipendGrievanceWorkflow.jsx'
      ),
  },
];
