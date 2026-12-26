export default [
  {
    path: 'public-housing-repair-tracker',
    title: 'Public Housing Common Area Repair Contract & Resident Notice Tracker',
    summary:
      'Housing-block work timeline linking authority notices, repair contracts, inspection records, completion updates, and grievance routes — strictly public common-area records with provenance, health checks, role-gated correction queue, and version diffs.',
    load: () => import('../../features/publicHousingRepairTracker/PublicHousingRepairTracker.jsx'),
  },
];
