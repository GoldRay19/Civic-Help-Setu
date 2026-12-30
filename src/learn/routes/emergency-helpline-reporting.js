/**
 * @file emergency-helpline-reporting.js
 * @description Auto-discovered Learn route entry for Issue #8100.
 */

export default [
  {
    path: 'emergency-helpline-reporting',
    title: 'Emergency Helpline Wrong-Number & Failed-Contact Reporting',
    summary:
      'Report disconnected, incorrect, duplicated, or misrouted emergency and public-service helpline numbers with evidence fields, duplicate detection, reviewer-gated verification, audit history, and urgent fallback guidance.',
    load: () =>
      import(
        '../../features/emergencyHelplineReporting/EmergencyHelplineReporting.jsx'
      ),
  },
];
