export default [
  {
    path: 'grievance-transfer-continuity-graph',
    title: 'Inter-Department Public Grievance Transfer & Ownership Continuity Graph',
    summary:
      'Track user-maintained grievance reference handoffs across departments with transfer chronology, response dependencies, duplicate evidence detection, escalation guidance, source/last-verified inspection, explicit conflict/unavailable states, and PII protection.',
    load: () =>
      import(
        '../../features/grievanceTransferContinuityGraph/GrievanceTransferContinuityGraph.jsx'
      ),
  },
];
