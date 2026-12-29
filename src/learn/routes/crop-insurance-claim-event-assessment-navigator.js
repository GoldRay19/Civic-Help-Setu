/**
 * @file crop-insurance-claim-event-assessment-navigator.js
 * @description Auto-discovered Learn route entry for Issue #7491.
 */

export default [
  {
    path: 'crop-insurance-claim-event-assessment-navigator',
    title: 'Crop Insurance Claim Event and Assessment Process Navigator',
    summary:
      'Independent, jurisdiction-aware workflow guide for tracing crop insurance claim events, 72-hour intimation vs area triggers, assessment tracks, official source freshness and review states, escalation authorities, and separate unverified community reports. Not a government portal; no live filing or claim status verification.',
    load: () =>
      import(
        '../../features/cropInsuranceClaimEventAssessmentNavigator/CropInsuranceClaimEventAssessmentNavigator.jsx'
      ),
  },
];
