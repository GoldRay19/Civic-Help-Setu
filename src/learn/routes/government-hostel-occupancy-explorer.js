export default [
  {
    path: 'government-hostel-occupancy-explorer',
    title: 'Government Hostel Occupancy Rule, Warden Contact and Inspection Disclosure Explorer',
    summary:
      'Public reference to government student and worker hostel rules, published occupancy standards, inspection disclosure routes, stale contact alerts, rule revision timelines, escalation channels, and printable privacy-safe checklists.',
    load: () =>
      import(
        '../../features/governmentHostelOccupancyExplorer/GovernmentHostelOccupancyExplorer.jsx'
      ),
  },
];
