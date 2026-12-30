/**
 * @file time-bound-public-grievance-escalation-appeal-tracker-6909.js
 * @description Auto-discovered Learn route entry for Issue #6909.
 */

export default [
  {
    path: 'time-bound-public-grievance-escalation-appeal-tracker-6909',
    title: 'Time-Bound Public Grievance Escalation and Appeal Tracker (Guide #6909)',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body public grievance channels. Covers authority routing, decision checkpoints, process stages, calendar vs working-day SLA notices, appeal window estimation, document preparation, status explanations, conflict/freshness indicators, and privacy-minimized local controls. Not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/publicGrievanceEscalationTracker6909/PublicGrievanceEscalationTracker6909.jsx'
      ),
  },
];
