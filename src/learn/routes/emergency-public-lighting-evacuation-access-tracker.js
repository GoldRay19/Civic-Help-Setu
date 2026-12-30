/**
 * @file emergency-public-lighting-evacuation-access-tracker.js
 * @description Auto-discovered Learn route entry for Issue #8122.
 */

export default [
  {
    path: 'emergency-public-lighting-evacuation-access-tracker',
    title: 'Emergency Public Lighting Failure & Evacuation Access Complaint Tracker',
    summary:
      'Public reporting preparation and follow-up guide for failed streetlights affecting evacuation routes, transit stops, relief shelters, and emergency facilities. Routes to verified local authorities or utilities, flags unclear ownership, groups repeated approximate-location reports locally, monitors stale work statuses without inventing repair deadlines, and minimizes personal data. Not a government service or live outage feed.',
    load: () =>
      import(
        '../../features/emergencyPublicLightingTracker/EmergencyPublicLightingTracker.jsx'
      ),
  },
];
