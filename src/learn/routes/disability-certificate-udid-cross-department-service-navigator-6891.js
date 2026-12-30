/**
 * @file disability-certificate-udid-cross-department-service-navigator-6891.js
 * @description Auto-discovered Learn route entry for Issue #6891.
 */

export default [
  {
    path: 'disability-certificate-udid-cross-department-service-navigator-6891',
    title: 'Disability Certificate & UDID Cross-Department Service Navigator (#6891)',
    summary:
      'Independent, jurisdiction-aware workflow mapping Central, State/UT, District, and Local-Body authorities across UDID certification (S.O. 6289(E) & Forms IV–VIII), Indian Railways Divyangjan concessions, NSAP/state pensions, NSP scholarships, ADIP/ALIMCO, NDFDC, DigiLocker, Section 59 appeals, official-source freshness, and privacy-minimized local storage. Not a government service or guarantee.',
    load: () =>
      import(
        '../../features/disabilityUdidNavigator6891/DisabilityUdidNavigator6891.jsx'
      ),
  },
];
