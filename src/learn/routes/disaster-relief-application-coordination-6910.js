/**
 * @file disaster-relief-application-coordination-6910.js
 * @description Auto-discovered Learn route entry for Issue #6910.
 */

export default [
  {
    path: 'disaster-relief-application-coordination-6910',
    title: 'Disaster Relief Application & Multi-Agency Benefit Coordination (#6910)',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body authorities for disaster relief applications and multi-agency benefit coordination. Displays issuing authority, official HTTPS source URLs, last-verified dates, rule versions, freshness/conflict alerts, document preparation checklists, status explanations, safe escalation options, and privacy-minimized local controls. Not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/disasterReliefApplication6910/DisasterReliefApplication6910.jsx'
      ),
  },
];
