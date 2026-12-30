/**
 * @file disability-certificate-udid-cross-department-service-navigator-6911.js
 * @description Auto-discovered Learn route entry for Issue #6911.
 */

export default [
  {
    path: 'disability-certificate-udid-cross-department-service-navigator-6911',
    title: 'Disability Certificate & UDID Cross-Department Service Navigator (#6911)',
    summary:
      'Independent, jurisdiction-aware guided workflow mapping Central, State/UT, District, and Local-Body authorities across UDID certification (S.O. 6289(E) & Forms IV–VIII), Indian Railways concessions, NSAP/state pensions, NSP scholarships, ADIP/ALIMCO, NDFDC, DigiLocker, Section 59 appeals, source freshness, and privacy-minimized local state. Information/navigation aid only.',
    load: () =>
      import(
        '../../features/disabilityUdidNavigator6911/DisabilityUdidNavigator6911.jsx'
      ),
  },
];
