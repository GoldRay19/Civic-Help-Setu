/**
 * @file irrigation-canal-schedule-verification-hub.js
 * @description Auto-discovered Learn route entry for Issue #7492.
 */

export default [
  {
    path: 'irrigation-canal-schedule-verification-hub',
    title: 'Irrigation Canal Schedule and Water-Release Notice Verification Hub',
    summary:
      'Configurable citizen hub for verifying canal rotation schedules, reservoir water-release orders, superseding chains, conflicting notices, official source freshness, and strictly separated unverified community observations. Informational verification aid only — not a live SCADA feed or government order portal.',
    load: () =>
      import(
        '../../features/irrigationCanalScheduleVerificationHub/IrrigationCanalScheduleVerificationHub.jsx'
      ),
  },
];
