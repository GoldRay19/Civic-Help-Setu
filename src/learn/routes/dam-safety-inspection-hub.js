export default [
  {
    path: 'dam-safety-inspection-hub',
    title: 'Public Dam Safety Inspection Notice & Downstream Preparedness Hub',
    summary:
      'Browse publicly approved dam safety inspection notices, separated routine maintenance advisories and emergency warnings, official flood bulletin links, duplicate-name and multi-state basin warnings, revision histories, plain-language glossary, and printable emergency information cards.',
    load: () =>
      import('../../features/damSafetyInspectionHub/DamSafetyHub.jsx'),
  },
];
