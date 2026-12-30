export default [
  {
    path: 'public-hospital-emergency-disruption-directory',
    title: 'Public Hospital Emergency Service Disruption & Alternate Facility Notice Directory',
    summary:
      'Verified notice directory for public hospital emergency department interruptions, temporary closures, referral arrangements, and designated alternate facilities with issuing authority, timestamps, stale-closure/conflict/broken-link alerts, and clear 112/108 escalation.',
    load: () =>
      import(
        '../../features/publicHospitalEmergencyDisruptionDirectory/PublicHospitalEmergencyDisruptionDirectory.jsx'
      ),
  },
];
