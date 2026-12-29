export default [
  {
    path: 'disability-assistive-device-scheme-guide',
    title: 'Disability Assistive Device Scheme Assessment and Distribution Guide',
    summary:
      'Jurisdiction-aware navigator for assistive device scheme discovery, administrative eligibility pre-checks (separate from clinical assessment), authorised distribution channels, repair support, official source provenance, and local content-maintenance review.',
    load: () =>
      import(
        '../../features/disabilityAssistiveDeviceSchemeGuide/DisabilityAssistiveDeviceSchemeGuide.jsx'
      ),
  },
];
