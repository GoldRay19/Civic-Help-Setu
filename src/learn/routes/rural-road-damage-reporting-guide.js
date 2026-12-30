export default [
  {
    path: 'rural-road-damage-reporting-guide',
    title: 'Rural Road Damage Reporting & Maintenance Follow-Up Guide',
    summary:
      'Complaint preparation flow for reporting damaged rural roads, identifying the relevant local engineering authority, location and photo evidence guidance, duplicate-report handling, official government sources, and clear status limitations. Local preparation guide only.',
    load: () =>
      import(
        '../../features/ruralRoadDamageReporting/RuralRoadDamageReportingGuide.jsx'
      ),
  },
];
