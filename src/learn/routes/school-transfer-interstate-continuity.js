export default [
  {
    path: 'school-transfer-interstate-continuity',
    title: 'Government School Transfer and Inter-State Student Record Continuity',
    summary:
      'Jurisdiction-aware guidance across central, state/UT, district, and local-body school authorities (RTE Act Sec. 5(3), UDISE+ PEN, APAAR consent notices, KVS/NVS, state EMIS portals, board equivalence), with source freshness indicators, conflict alerts, and privacy-safe session-only preparation packets.',
    load: () => import('../../features/schoolTransferInterstateContinuity/Workspace.jsx'),
  },
];
