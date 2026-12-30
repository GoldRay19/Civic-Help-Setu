export default [
  {
    path: 'critical-power-outage-dashboard',
    title: 'Critical Public-Service Power Outage Reporting & Restoration Dashboard',
    summary:
      'Multi-service power outage reporting and restoration communication workspace with area grouping, linked incidents, verified public updates (source, timestamp, confidence), essential-service impact register, utility routing, escalation timers, immutable status history, assistive-equipment guidance, and strict privacy/access-control safeguards.',
    load: () =>
      import(
        '../../features/criticalPowerOutageDashboard/CriticalPowerOutageDashboard.jsx'
      ),
  },
];
