export default [
  {
    path: 'critical-infrastructure-outage-escalation',
    title: 'Critical Public Infrastructure Emergency Outage Escalation Planner',
    summary:
      'Plan escalation for prolonged failures of evacuation-route street lighting, relief-site public toilets, emergency-facility access ramps, and backup power or water pumping—with cross-agency routing, evidence checklists, local masked reference tracking, and verified source freshness.',
    load: () =>
      import(
        '../../features/criticalInfrastructureOutageEscalation/CriticalInfrastructureOutageEscalation.jsx'
      ),
  },
];
