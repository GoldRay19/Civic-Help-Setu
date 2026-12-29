export default [
  {
    path: 'public-transport-accessibility-audit',
    title: 'Public Transport Accessibility Audit and Barrier Resolution Portal',
    summary:
      'Jurisdiction-aware guidance across central, state/UT, district, and local-body transport authorities (RPwD Act 2016 Sec. 40/41/44, Rule 15 / G.S.R. 413(E) Harmonised Guidelines 2021, AIS-052/AIS-153, Indian Railways 2023 Guidelines, DGCA CAR), with source freshness checks, conflict alerts, and privacy-safe session-only preparation packets.',
    load: () =>
      import('../../features/publicTransportAccessibilityAudit/Workspace.jsx'),
  },
];
