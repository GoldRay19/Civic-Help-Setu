/**
 * @file emergency-drainage-sewage-reporting-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8120:
 * Emergency public drainage overflow and sewage exposure reporting navigator.
 */

export default [
  {
    path: 'emergency-drainage-sewage-reporting-navigator',
    title: 'Emergency Public Drainage Overflow & Sewage Exposure Reporting Navigator',
    summary:
      'Guided, privacy-minimized civic workflow for sewage overflows, damaged drains, open covers, and public sanitation hazards that worsen during heavy rain or emergencies. Routes each category across municipal, water/sewerage, sanitation, pollution, and disaster authorities with urgency triage, safe evidence guidance, location privacy controls, duplicate checks, status history, and dated official sources. Not a government portal or emergency dispatch system.',
    load: () =>
      import(
        '../../features/emergencyDrainageSewageNavigator/EmergencyDrainageSewageNavigator.jsx'
      ),
  },
];
