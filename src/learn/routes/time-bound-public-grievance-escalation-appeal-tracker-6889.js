/**
 * @file time-bound-public-grievance-escalation-appeal-tracker-6889.js
 * @description Auto-discovered Learn route entry for Issue #6889.
 */

export default [
  {
    path: 'time-bound-public-grievance-escalation-appeal-tracker-6889',
    title: 'Time-Bound Public Grievance Escalation and Appeal Tracker',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body public grievance channels. Covers authority routing, official process stages, illustrative SLA and appeal window estimation, document preparation, status explanations, conflict/freshness indicators, and privacy-minimized local controls. Not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/publicGrievanceEscalationTracker6889/PublicGrievanceEscalationTracker6889.jsx'
      ),
  },
];
