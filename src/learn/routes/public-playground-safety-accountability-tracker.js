export default [
  {
    path: 'public-playground-safety-accountability-tracker',
    title: 'Public Playground Safety Inspection & Repair Accountability Tracker',
    summary:
      'Track playground equipment defects, inspection records, repair work orders, closure evidence, jurisdiction boundaries, source freshness, duplicate detection, and local review governance.',
    load: () =>
      import(
        '../../features/playgroundSafetyAccountability/AccountabilityTracker.jsx'
      ),
  },
];
