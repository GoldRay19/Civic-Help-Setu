export default [
  {
    path: 'emergency-water-tanker-verification',
    title: 'Emergency Domestic Water Tanker Verification Directory',
    summary:
      'Directory of official emergency tanker schedules, authorized supply points, water-quality advisories, complaint and lab-testing authority contacts, duplicate-report handling, and local status tracking. Does not certify water as safe or treat user reports as laboratory results.',
    load: () =>
      import(
        '../../features/emergencyWaterTankerVerification/EmergencyWaterTankerVerification.jsx'
      ),
  },
];
