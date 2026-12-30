/**
 * @file government-hostel-safeguarding-inspection-tracker.js
 * @description Auto-discovered Learn route entry for Issue #5795.
 */

export default [
  {
    path: 'government-hostel-safeguarding-inspection-tracker',
    title: 'Government Hostel Resident Safeguarding, Inspection Findings & Corrective Action Tracker',
    summary:
      'Source-linked transparency workspace and multi-step citizen preparation workflow for government hostel safeguarding oversight, inspection disclosures, strict jurisdiction separation, notice version comparison, accessible visual summaries, privacy-safe local drafts, and role-aware public info review.',
    load: () =>
      import(
        '../../features/governmentHostelSafeguardingTracker/GovernmentHostelSafeguardingTracker.jsx'
      ),
  },
];
