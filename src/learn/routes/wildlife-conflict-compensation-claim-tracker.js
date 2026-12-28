export default [
  {
    path: 'wildlife-conflict-compensation-claim-tracker',
    title: 'Wildlife Conflict Compensation Claim and Forest Department Response Tracker',
    summary:
      'Jurisdiction-aware civic guide helping residents identify the right central, state, district, or local-body authority, prepare privacy-minimized claim documents, understand forest department process stages, check source freshness, and find safe escalation options.',
    load: () =>
      import(
        '../../features/wildlifeConflictCompensationTracker/WildlifeConflictCompensationTracker.jsx'
      ),
  },
];
