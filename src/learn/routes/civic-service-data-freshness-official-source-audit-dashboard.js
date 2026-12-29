export default [
  {
    path: 'civic-service-data-freshness-official-source-audit-dashboard',
    title: 'Civic Service Data Freshness and Official Source Audit Dashboard',
    summary:
      'Admin workflow and citizen-facing freshness guide for monitoring official source URLs, last-verified dates, recorded broken links, conflicting eligibility details, stale guidance, local evidence snapshots, and plain-language warnings across jurisdictions. Informational only — no live crawling or government affiliation.',
    load: () =>
      import(
        '../../features/civicServiceDataFreshnessAudit/CivicServiceDataFreshnessDashboard.jsx'
      ),
  },
];
