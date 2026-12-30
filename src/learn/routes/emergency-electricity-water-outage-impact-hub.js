export default [
  {
    path: 'emergency-electricity-water-outage-impact-hub',
    title: 'Emergency Electricity & Water Outage Impact Reporting Hub',
    summary:
      'Multi-utility disruption hub connecting residents to official outage notices, complaint channels, emergency supply announcements, and restoration updates with confirmed vs unverified separation, duplicate/ETA-conflict detection, offline summaries, and privacy-safe impact reporting.',
    load: () =>
      import(
        '../../features/emergencyElectricityWaterOutageImpactHub/OutageImpactHub.jsx'
      ),
  },
];
