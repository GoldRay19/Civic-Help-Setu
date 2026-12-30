export default [
  {
    path: 'street-lighting-failure-mapping-ward-sla-monitor',
    title: 'Street Lighting Failure Mapping & Ward-Level Repair SLA Monitor',
    summary:
      'Jurisdiction-aware civic workflow across central standards, state DISCOM/PWD oversight, district directories, and municipal ward electrical wings—with non-personal pole/corridor failure mapping, repair SLA monitoring, source freshness provenance, privacy-safe local tracking, and safe escalation. Information and navigation aid only.',
    load: () =>
      import(
        '../../features/streetLightingFailureWardSla/StreetLightingFailureWardSlaMonitor.jsx'
      ),
  },
];
