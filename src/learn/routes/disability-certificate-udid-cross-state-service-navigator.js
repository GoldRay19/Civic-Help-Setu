/**
 * @file disability-certificate-udid-cross-state-service-navigator.js
 * @description Auto-discovered Learn route entry for issue #7271.
 */

export default [
  {
    path: 'disability-certificate-udid-cross-state-service-navigator',
    title: 'Disability Certificate and UDID Cross-State Service Navigator',
    summary:
      'Accessible, bilingual guide to initial disability assessment, UDID enrolment, renewals, profile corrections, cross-state portability, and Section 59 appeals — distinguishing central RPwD Act rules from state medical-board procedures with official source provenance.',
    load: () =>
      import(
        '../../features/disabilityUdidNavigator/DisabilityUdidNavigator.jsx'
      ),
  },
];
