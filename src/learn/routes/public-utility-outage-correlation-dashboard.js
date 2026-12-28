export default [
  {
    path: 'public-utility-outage-correlation-dashboard',
    title: 'Public Utility Outage Correlation & Multi-Department Incident Dashboard',
    summary:
      'Jurisdiction-aware civic navigation workflow to correlate overlapping utility outages across electricity, water, piped gas, drainage, streetlighting, and telecom — separating central, state, district, and local-body duties with source provenance, freshness flags, document checklists, and safe escalation options.',
    load: () =>
      import(
        '../../features/publicUtilityOutageCorrelation/OutageCorrelationDashboard.jsx'
      ),
  },
];
