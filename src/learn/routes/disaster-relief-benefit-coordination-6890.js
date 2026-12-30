/**
 * @file disaster-relief-benefit-coordination-6890.js
 * @description Auto-discovered Learn route entry for Issue #6890.
 */

export default [
  {
    path: 'disaster-relief-benefit-coordination-6890',
    title: 'Disaster Relief Application & Multi-Agency Benefit Coordination',
    summary:
      'Independent, jurisdiction-aware civic workflow across Central, State/UT, District, and Local-Body authorities for disaster relief applications and multi-agency benefit coordination. Shows official sources, freshness and conflict indicators, document preparation, status explanations, and privacy-minimized local controls. Not a government service, legal determination, or emergency dispatch system.',
    load: () =>
      import(
        '../../features/disasterReliefBenefitCoordination6890/DisasterReliefBenefitCoordination6890.jsx'
      ),
  },
];
