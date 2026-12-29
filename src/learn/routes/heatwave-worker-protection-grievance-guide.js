export default [
  {
    path: 'heatwave-worker-protection-grievance-guide',
    title: 'Heatwave Public Facility & Worker Protection Grievance Guide',
    summary:
      'Jurisdiction-aware grievance guide for unsafe outdoor work conditions, missing drinking water or shade, heat-relief facility gaps, verified safety resources, emergency signposting (112/108), and transparent source provenance.',
    load: () =>
      import('../../features/heatwaveWorkerProtectionGrievanceGuide/HeatwaveWorkerProtectionGrievanceGuide.jsx'),
  },
];
