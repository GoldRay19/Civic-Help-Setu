export default [
  {
    path: 'public-transport-accessibility-barrier-portal',
    title: 'Public Transport Accessibility Audit and Barrier Resolution Portal',
    summary:
      'Jurisdiction-aware guided workflow covering central, state, district, and local-body authorities, official-source provenance and freshness indicators, conflict/staleness handling, document prep, privacy-safe local audit drafts, and safe escalation paths.',
    load: () =>
      import(
        '../../features/publicTransportAccessibilityBarrierPortal/PublicTransportAccessibilityBarrierPortal.jsx'
      ),
  },
];
