export default [
  {
    path: 'emergency-electricity-water-outage-hub',
    title: 'Emergency Electricity & Water Outage Impact Reporting Hub',
    summary:
      'Multi-utility public information hub for major electricity and water disruptions. Filter by locality, separate confirmed official estimates from unverified observations, inspect duplicate or conflicting ETAs and missing feeds, generate offline summaries, and draft privacy-safe impact reports without sensitive health or household vulnerability data.',
    load: () =>
      import(
        '../../features/emergencyElectricityWaterOutageHub/OutageImpactHub.jsx'
      ),
  },
];
